import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const accountId =
  process.env.CLOUDFLARE_ACCOUNT_ID ||
  (existsSync(".local/account-id")
    ? readFileSync(".local/account-id", "utf8").trim()
    : "");
const [action] = process.argv.slice(2);
const run = (args, read = false) =>
  execFileSync(process.execPath, args, {
    stdio: read ? ["ignore", "pipe", "inherit"] : "inherit",
    encoding: "utf8",
    env: {
      ...process.env,
      WRANGLER_SEND_METRICS: "false",
      WRANGLER_LOG_PATH: ".local/wrangler.log",
      CLOUDFLARE_ACCOUNT_ID: accountId,
    },
  });
const cf = (args, read = false) =>
  run(["node_modules/wrangler/bin/wrangler.js", ...args], read);
function build(ui = false) {
  run(["cloud/public.cjs"]);
  run(["cloud/public-test.mjs", ...(ui ? ["--ui"] : [])]);
  run(["cloud/d1-test.mjs"]);
}
function deploy() {
  if (!/^[a-f0-9]{32}$/i.test(accountId))
    throw Error("CLOUDFLARE_ACCOUNT_ID eksik.");
  build();
  const dbName = "yemek-listem";
  const databases = JSON.parse(cf(["d1", "list", "--json"], true));
  const matches = databases.filter((db) => db.name === dbName && db.uuid);
  if (matches.length !== 1)
    throw Error("Mevcut yemek-listem D1 bağlantısı bulunamadı. Yayın durdu.");
  const check = "SELECT count(*) AS missing FROM kitchen k LEFT JOIN authors a ON k.author_id = a.id WHERE a.id IS NULL";
  const [verification] = JSON.parse(cf([
    "d1", "execute", dbName, "--remote", "--json", "--command", check,
  ], true));
  if (verification?.results?.[0]?.missing !== 0)
    throw Error("Tarif sahibi geçişi eksik. Yayın durdu.");
  const schema = JSON.parse(cf(["d1", "execute", dbName, "--remote", "--json",
    "--command", "SELECT member_id FROM authors UNION ALL SELECT revision FROM kitchen UNION ALL SELECT revision FROM recipe_trash LIMIT 0"], true));
  if (!schema[0]?.success) throw Error("004-members.sql geçişi eksik.");
  cf(["d1","execute",dbName,"--remote","--json","--command","SELECT request_key FROM recipe_requests UNION ALL SELECT key FROM food_cache LIMIT 0"], true);
  run(["cloud/require-backup.mjs"]);
  const config = {
    name: "yemek-listem",
    account_id: accountId,
    main: "cloud/public-worker.mjs",
    compatibility_date: "2025-12-01",
    workers_dev: true,
    triggers: { crons: ["15 1 * * *"] },
    assets: { directory: "./assets" },
    keep_vars: true,
    d1_databases: [
      { binding: "DB", database_name: dbName, database_id: matches[0].uuid },
    ],
  };
  writeFileSync("wrangler.live.json", JSON.stringify(config, null, 2));
  cf(["deploy", "--config", "wrangler.live.json"]);
}
switch (action) {
  case "dev":
    run(["cloud/public.cjs"]);
    await import("./preview.mjs");
    break;
  case "test":
    build(process.argv.includes("--ui"));
    break;
  case "login":
    cf([
      "login",
      "--use-keyring",
      "--scopes",
      "account:read",
      "user:read",
      "workers_scripts:write",
      "d1:write",
    ]);
    break;
  case "deploy":
    if (process.argv[3] === "Yayımla") deploy();
    else console.log("Yayın iptal edildi.");
    break;
  default:
    throw Error("Bilinmeyen komut");
}
