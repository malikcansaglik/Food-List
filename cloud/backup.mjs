import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const verifyOnly = process.argv[2] === "--verify";
const folder = ".local/backups/" + new Date().toISOString().replace(/[:.]/g, "-");
const file = verifyOnly ? process.argv[3] : folder + "/yemek-listem.sql";
if (!verifyOnly) {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID || readFileSync(".local/account-id", "utf8").trim();
  mkdirSync(folder, { recursive: true });
  execFileSync(process.execPath, [
    "node_modules/wrangler/bin/wrangler.js", "d1", "export", "yemek-listem",
    "--remote", "--skip-confirmation", "--output", file,
  ], {
    env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: account, WRANGLER_SEND_METRICS: "false" },
    stdio: "inherit",
  });
}

const bytes = readFileSync(file);
const hash = createHash("sha256").update(bytes).digest("hex");
const db = new DatabaseSync(":memory:");
try {
  // D1 exports can create child tables before their referenced parents.
  db.exec("PRAGMA foreign_keys=OFF");
  db.exec(bytes.toString("utf8"));
  db.exec("PRAGMA foreign_keys=ON");
  if (db.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
      db.prepare("PRAGMA foreign_key_check").get()) throw Error("Yedek bütünlüğü doğrulanamadı.");
  const stats = db.prepare("SELECT count(*) AS recipes, sum(fav) AS favorites FROM kitchen").get();
  if (!verifyOnly) writeFileSync(file + ".sha256", hash + "  yemek-listem.sql\n", { flag: "wx" });
  console.log(file, hash, stats);
} finally {
  db.close();
}
