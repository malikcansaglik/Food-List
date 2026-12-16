import { DatabaseSync } from "node:sqlite";
import { readFileSync, writeFileSync } from "node:fs";
import { localDatabase } from "./local-db.mjs";
import { backfillAuthors } from "./public-api.mjs";

// Input is a local SQLite copy restored from a pre-migration D1 export.
// Work on a private in-memory copy. Never connect to a remote database.
const source = new DatabaseSync(process.argv[2], { readOnly: true });
const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("./public-schema.sql", import.meta.url), "utf8"));
const insert = db.prepare("INSERT INTO kitchen(id, data, fav) VALUES (?, ?, ?)");
for (const row of source.prepare("SELECT id, data, fav FROM kitchen").iterate())
  insert.run(row.id, row.data, row.fav);
source.close();

const schema = readFileSync(new URL("./001-authors.sql", import.meta.url), "utf8");
db.exec(schema);
await backfillAuthors(localDatabase(db));
const sql = [schema];
for (const row of db.prepare(`
  SELECT id, quote(name) AS name, quote(name_key) AS key, quote(slug) AS slug
  FROM authors ORDER BY id`).iterate()) {
  sql.push(`INSERT INTO authors(id,name,name_key,slug) VALUES (${row.id},${row.name},${row.key},${row.slug});`);
}
for (const row of db.prepare(`
  SELECT id, author_id, quote(json_extract(data, '$.author')) AS name FROM kitchen`).iterate()) {
  sql.push(`UPDATE kitchen SET author_id = ${row.author_id} WHERE id = ${row.id} AND json_extract(data, '$.author') IS ${row.name};`);
}
db.close();
writeFileSync(process.argv[3], sql.join("\n") + "\n", { flag: "wx" });
