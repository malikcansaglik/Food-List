import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync, existsSync } from "node:fs";
import { localDatabase } from "./cloud/local-db.mjs";
import worker, { maxBytes, pagePath, backfillAuthors } from "./cloud/public-worker.mjs";
mkdirSync(".local", { recursive: true });
const db = new DatabaseSync(".local/preview.sqlite");
if (
  !db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='kitchen'",
    )
    .get()
) {
  db.exec("BEGIN");
  db.exec(readFileSync("cloud/public-schema.sql", "utf8"));
  if (existsSync(".seed.json")) {
    const add = db.prepare("INSERT INTO kitchen(id,data,fav) VALUES(?,?,?)");
    for (const { id, fav, ...recipe } of JSON.parse(
      readFileSync(".seed.json", "utf8"),
    ))
      add.run(id, JSON.stringify(recipe), Number(fav));
  }
  db.exec("COMMIT");
}
const DB = localDatabase(db);
if (!db.prepare("PRAGMA table_info(kitchen)").all().some((col) => col.name === "author_id")) {
  db.exec("BEGIN");
  try {
    db.exec(readFileSync("cloud/001-authors.sql", "utf8"));
    await backfillAuthors(DB);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
db.exec(readFileSync("cloud/002-author-cleanup.sql", "utf8"));
const host = "127.0.0.1:4388";
const origin = "http://" + host;
const files = {
  "/media/ramen.jpg": ["assets/media/ramen.jpg", "image/jpeg"],
  "/media/ramen.mp4": ["assets/media/ramen.mp4", "video/mp4"],
  "/": ["index.html", "text/html"],
  "/style.css": ["style.css", "text/css"],
  "/app.js": ["app.js", "text/javascript"],
};
createServer(async (req, res) => {
  try {
    if (req.headers.host !== host) {
      res.writeHead(403).end();
      return;
    }
    const path = pagePath(new URL(req.url, origin).pathname);
    if (req.method === "GET" && Object.hasOwn(files, path)) {
      const [file, type] = files[path];
      res.writeHead(200, {
        "Content-Type": type.startsWith("text/")
          ? type + "; charset=utf-8"
          : type,
        "Cache-Control": "no-store",
      });
      return res.end(readFileSync(file));
    }
    if (req.method !== "POST" || path !== "/") {
      res.writeHead(404).end();
      return;
    }
    let size = 0;
    const chunks = [];
    for await (const chunk of req) {
      if ((size += chunk.length) > maxBytes) {
        res.writeHead(413).end();
        return;
      }
      chunks.push(chunk);
    }
    const response = await worker.fetch(
      new Request(origin, {
        method: "POST",
        headers: req.headers,
        body: Buffer.concat(chunks),
      }),
      { DB },
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  } catch {
    res.writeHead(500).end();
  }
}).listen(4388, "127.0.0.1", () => console.log("Yerel önizleme " + origin));
