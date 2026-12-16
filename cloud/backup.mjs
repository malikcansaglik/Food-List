import { execFileSync } from "node:child_process";
import { createCipheriv, createDecipheriv, privateDecrypt, publicEncrypt, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

function verify(bytes) {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("PRAGMA foreign_keys=OFF");
    db.exec(bytes.toString("utf8"));
    db.exec("PRAGMA foreign_keys=ON");
    if (db.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
        db.prepare("PRAGMA foreign_key_check").get()) throw Error("Invalid D1 backup");
    db.prepare("SELECT id, data, fav FROM kitchen LIMIT 1").get();
    // Backups before membership support do not have these tables.
    if (db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='members'").get()) {
      const broken = db.prepare(`SELECT 1 FROM kitchen k LEFT JOIN authors a ON a.id=k.author_id
        WHERE a.id IS NULL OR NOT json_valid(k.data)
        UNION ALL SELECT 1 FROM stars s
        WHERE NOT EXISTS (SELECT 1 FROM kitchen WHERE id=s.recipe_id)
          AND NOT EXISTS (SELECT 1 FROM recipe_trash WHERE id=s.recipe_id)
        LIMIT 1`).get();
      if (broken) throw Error("Invalid recipe or favorite relationship");
    }
  } finally {
    db.close();
  }
}

function encrypt(sql) {
  const key = randomBytes(32);
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  const wrapped = publicEncrypt({
    key: readFileSync(new URL("./backup-public.txt", import.meta.url)), oaepHash: "sha256",
  }, key);
  const payload = Buffer.concat([cipher.update(sql), cipher.final()]);
  return Buffer.concat([wrapped, nonce, cipher.getAuthTag(), payload]);
}

function decrypt(bytes) {
  const key = privateDecrypt({
    key: readFileSync(".local/food-list-recovery.pem"), oaepHash: "sha256",
  }, bytes.subarray(0, 384));
  const cipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(384, 396));
  cipher.setAuthTag(bytes.subarray(396, 412));
  return Buffer.concat([cipher.update(bytes.subarray(412)), cipher.final()]);
}

const [mode, input, output] = process.argv.slice(2);
if (mode === "--verify" || mode === "--test" || mode === "--restore") {
  const bytes = readFileSync(input);
  const sql = mode === "--restore" ? decrypt(bytes) : bytes;
  verify(sql);
  if (mode === "--test" && !decrypt(encrypt(sql)).equals(sql)) throw Error("Round trip failed");
  if (mode === "--restore" && output) writeFileSync(output, sql, { flag: "wx" });
  console.log("Backup verified");
} else {
  const { GITHUB_ACTIONS, RUNNER_TEMP, CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID } = process.env;
  if (GITHUB_ACTIONS !== "true" || !CLOUDFLARE_API_TOKEN || !CLOUDFLARE_ACCOUNT_ID)
    throw Error("GitHub Actions and Cloudflare secrets required");
  const file = join(RUNNER_TEMP, "yemek-listem.sql");
  try {
    // Suppress temporary signed download links in public Actions logs.
    execFileSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js",
      "d1", "export", "yemek-listem", "--remote", "--skip-confirmation", "--output", file],
      { stdio: "ignore" });
    const sql = readFileSync(file);
    verify(sql);
    writeFileSync("yemek-listem.sql.enc", encrypt(sql), { flag: "wx" });
  } catch {
    throw Error("D1 export or integrity check failed");
  } finally {
    try { unlinkSync(file); } catch (e) { if (e.code !== "ENOENT") throw e; }
  }
}
