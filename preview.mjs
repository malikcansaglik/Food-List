import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync, mkdirSync, existsSync } from "node:fs";
import { localDatabase } from "./cloud/local-db.mjs";
import worker from "./cloud/public-worker.mjs";
import { maxBytes, pagePath, backfillAuthors } from "./cloud/public-api.mjs";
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
if (!db.prepare("PRAGMA table_info(kitchen)").all().some(c => c.name === "revision"))
  db.exec("BEGIN;" + readFileSync("cloud/003-recovery.sql", "utf8") + "COMMIT;");
if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name='members'").get())
  db.exec("BEGIN;" + readFileSync("cloud/004-members.sql", "utf8") + "COMMIT;");
db.exec(readFileSync("cloud/005-recipes.sql", "utf8"));
const host = "127.0.0.1:4388";
const origin = "http://" + host;
const files = {
  "/media/ramen.jpg": ["assets/media/ramen.jpg", "image/jpeg"],
  "/media/ramen.mp4": ["assets/media/ramen.mp4", "video/mp4"],
  "/": ["index.html", "text/html"],
  "/style.css": ["style.css", "text/css"],
  "/food.js": ["food.js", "text/javascript"],
  "/nutrition.js": ["nutrition.js", "text/javascript"],
  "/recipe-tools.js": ["recipe-tools.js", "text/javascript"],
  "/recipe-editor.js": ["recipe-editor.js", "text/javascript"],
  "/account.js": ["account.js", "text/javascript"],
  "/app.js": ["app.js", "text/javascript"],
};
for (const [dir, ext, mime] of [["fonts","woff2","font/woff2"], ["media","webp","image/webp"]]) {
  for (const name of readdirSync("assets/" + dir)) {
    if (name.endsWith("." + ext)) files["/" + dir + "/" + name] = ["assets/" + dir + "/" + name, mime];
  }
}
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
    if (req.method === "GET" && (path.startsWith("/photo/") || path.startsWith("/tarif/") || ["/robots.txt","/sitemap.xml"].includes(path))) {
      const image = await worker.fetch(new Request(origin + path), { DB });
      res.writeHead(image.status, Object.fromEntries(image.headers));
      return res.end(Buffer.from(await image.arrayBuffer()));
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
      { DB, GEMINI_API_KEY: process.env.GEMINI_API_KEY,
        GEMINI_IMAGE_MODEL: process.env.GEMINI_IMAGE_MODEL, ADMIN_SETUP_CODE: process.env.ADMIN_SETUP_CODE },
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  } catch {
    res.writeHead(500).end();
  }
}).listen(4388, "127.0.0.1", () => console.log("Yerel önizleme " + origin));
