// Generate a reviewable SQL file locally. Never contact D1 or publish from here.
import { DatabaseSync } from "node:sqlite";
import { readFileSync, writeFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync("food.js", "utf8");
const servings = runInNewContext(source + "\nrecipe => profiles[signature({ing:recipe.ing})]?.servings");
const db = new DatabaseSync(process.argv[2] || ".local/preview.sqlite", { readOnly: true });
const sql = [readFileSync("cloud/005-recipes.sql", "utf8")];
const rows = db.prepare("SELECT id, revision, json_extract(data,'$.ing') ing FROM kitchen WHERE COALESCE(json_extract(data,'$.serv'),'')=''").all();
for (const {id, revision, ing} of rows) {
  const n = servings({ing: JSON.parse(ing)});
  if (!n) continue;
  const value = ing.replaceAll("'", "''");
  sql.push(`UPDATE kitchen SET data=json_set(data,'$.serv','${n}'), revision=revision+1
WHERE id=${id} AND revision=${revision} AND json_extract(data,'$.ing')='${value}'
AND COALESCE(json_extract(data,'$.serv'),'')='';`);
}
db.close();
const check = new DatabaseSync(":memory:");
check.exec("CREATE TABLE kitchen(id INTEGER PRIMARY KEY, revision INTEGER, data TEXT)");
const insert = check.prepare("INSERT INTO kitchen VALUES(?,?,?)");
for (const r of rows) insert.run(r.id, r.revision, JSON.stringify({ing:JSON.parse(r.ing)}));
const batch = sql.join("\n");
check.exec(batch);
const result = check.prepare("SELECT id,revision,data FROM kitchen").all();
for (const r of result) {
  const data = JSON.parse(r.data);
  if (Number(data.serv) !== servings(data) && servings(data)) throw Error("Porsiyon geçişi başarısız");
}
check.exec(batch);
if (JSON.stringify(result) !== JSON.stringify(check.prepare("SELECT id,revision,data FROM kitchen").all()))
  throw Error("Geçiş tekrarlanamıyor");
check.close();
writeFileSync(".local/005-reviewed.sql", batch);
console.log("Verified serving updates:", sql.length - 1);
