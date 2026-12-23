import { execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { readdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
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
const ci = process.env.GITHUB_ACTIONS === "true";
const repository = "malikcansaglik/Food-List";
// Synchronous Wrangler and backup jobs can outlive idle HTTP connections.
async function fetchCheck(url, options) {
  const headers = { ...options.headers, Connection: "close" };
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(url, { ...options, headers, signal: AbortSignal.timeout(30000) });
    } catch (error) {
      if (attempt >= 3 || !["UND_ERR_SOCKET", "ECONNRESET"].includes(error.cause?.code))
        throw error;
      console.warn("Bağlantı kesildi. Okuma kontrolü tekrarlanıyor.", new URL(url).hostname);
    }
  }
}

async function githubGet(path) {
  const response = await fetchCheck("https://api.github.com/repos/" + repository + path, {
    headers: { Authorization: "Bearer " + process.env.GITHUB_TOKEN, Accept: "application/vnd.github+json" },
  });
  if (!response.ok) throw Error("GitHub kontrolü başarısız: " + response.status);
  return response.json();
}
async function checkMain() {
  if (process.env.GITHUB_REPOSITORY !== repository || process.env.GITHUB_REF !== "refs/heads/main" ||
      process.env.GITHUB_EVENT_NAME !== "workflow_dispatch" ||
      !process.env.GITHUB_TOKEN || !process.env.CLOUDFLARE_API_TOKEN)
    throw Error("Yetkili manuel main yayın ortamı gerekli.");
  const git = args => execFileSync("git", args, { encoding: "utf8" }).trim();
  const sha = process.env.GITHUB_SHA;
  if (!/^[a-f0-9]{40}$/.test(sha || "") || git(["rev-parse", "HEAD"]) !== sha ||
      git(["status", "--porcelain"]) || (await githubGet("/git/ref/heads/main")).object.sha !== sha)
    throw Error("Çalışma alanı veya main değişti. Yayın durdu.");
  return sha;
}
async function checkTests(sha) {
  const { workflow_runs } = await githubGet("/actions/workflows/test.yml/runs?branch=main&head_sha=" + sha + "&per_page=20");
  if (!workflow_runs?.some(run => run.head_sha === sha && run.head_branch === "main" &&
      run.status === "completed" && run.conclusion === "success"))
    throw Error("Bu main commit için başarılı Food List tests sonucu bulunamadı.");
  console.log("Main ve testler doğrulandı:", sha);
}
async function checkWorker(databaseId) {
  const response = await fetchCheck("https://api.cloudflare.com/client/v4/accounts/" + accountId +
    "/workers/scripts/yemek-listem/settings", {
    headers: { Authorization: "Bearer " + process.env.CLOUDFLARE_API_TOKEN },
  });
  if (!response.ok) throw Error("Mevcut Worker doğrulanamadı: " + response.status);
  const { success, result } = await response.json();
  if (!success || !result?.bindings?.some(b => b.name === "DB" && b.type === "d1" &&
      (b.database_id ?? b.id) === databaseId))
    throw Error("Mevcut Worker D1 bağlantısı eşleşmiyor.");
  const keys = JSON.parse(cf(["secret", "list", "--config", "wrangler.live.json", "--format", "json"], true));
  if (!keys.some(k => k.name === "GEMINI_API_KEY")) throw Error("Gemini anahtarı eksik.");
}
function d1Snapshot() {
  const sql = "SELECT count(*) recipes, sum(fav) admin_favorites, (select count(*) from stars) member_favorites, (select count(*) from members) members, sum(revision) revisions, (select count(*) from kitchen k left join authors a on k.author_id=a.id where a.id is null) missing_owners, (select count(*) from stars s where not exists(select 1 from kitchen where id=s.recipe_id) and not exists(select 1 from recipe_trash where id=s.recipe_id)) orphan_favorites FROM kitchen";
  const [result] = JSON.parse(cf(["d1", "execute", "yemek-listem", "--remote", "--config", "wrangler.live.json", "--json", "--command", sql], true));
  const row = result?.results?.[0];
  if (!result?.success || !row || row.missing_owners !== 0 || row.orphan_favorites !== 0)
    throw Error("D1 bütünlük kontrolü başarısız.");
  return row;
}
async function checkLiveFiles() {
  const files = [
    "app.js", "style.css", "nutrition.js", "recipe-tools.js", "recipe-editor.js",
    "food.js", "account.js", "index.html",
    ...readdirSync("assets/media").filter(name => name.endsWith(".webp")).map(name => "assets/media/" + name),
    ...readdirSync("assets/fonts").filter(name => name.endsWith(".woff2")).map(name => "assets/fonts/" + name),
  ];
  for (const file of files) {
    const path = file === "index.html" ? "" : file.replace(/^assets\//, "");
    const expected = readFileSync(file);
    releaseStage = "Canlı dosya kontrolü: " + file;
    // Edge locations may briefly serve the previous Worker after deployment.
    for (const delay of [0, 3000, 7000, 15000]) {
      if (delay) await wait(delay);
      const response = await fetchCheck("https://yemek-listem.malikcan-saglik.workers.dev/" + path, {
        cache: "no-store",
      });
      const body = Buffer.from(await response.arrayBuffer());
      if (response.ok && expected.equals(body)) break;
      if (delay === 15000) throw Error("Canlı dosya eşleşmiyor: " + file);
    }
  }
}
let releaseStage = "Ön kontroller";
async function deploy() {
  if (!/^[a-f0-9]{32}$/i.test(accountId))
    throw Error("CLOUDFLARE_ACCOUNT_ID eksik.");
  if (ci) {
    await checkTests(await checkMain());
    run(["cloud/public.cjs"]);
  } else build();
  const dbName = "yemek-listem";
  const databases = JSON.parse(cf(["d1", "list", "--json"], true));
  const matches = databases.filter((db) => db.name === dbName && db.uuid);
  if (matches.length !== 1)
    throw Error("Mevcut yemek-listem D1 bağlantısı bulunamadı. Yayın durdu.");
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
  const before = ci ? (await checkWorker(matches[0].uuid), d1Snapshot()) : null;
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
  releaseStage = "Şifreli yedek";
  run(["cloud/require-backup.mjs"]);
  releaseStage = "Yedek sonrası main, Worker ve D1 kontrolü";
  if (ci) {
    await checkMain();
    await checkWorker(matches[0].uuid);
    if (JSON.stringify(d1Snapshot()) !== JSON.stringify(before))
      throw Error("Yedekleme sırasında D1 kayıtları değişti. Yayın durdu.");
  }
  releaseStage = "Cloudflare Worker ve statik dosya yüklemesi";
  cf(["deploy", "--config", "wrangler.live.json"]);
  if (ci) {
    releaseStage = "Yayın sonrası Worker, Gemini ve D1 kontrolü";
    await checkWorker(matches[0].uuid);
    if (JSON.stringify(d1Snapshot()) !== JSON.stringify(before))
      throw Error("Yayın sonrası D1 sayımları farklı. Canlı veriyi değiştirmeden incele.");
    releaseStage = "Canlı dosyalar ve main kontrolü";
    await checkLiveFiles();
    releaseStage = "Son main kontrolü";
    await checkMain();
    console.log("::notice::RELEASE PASS: GitHub, D1, Gemini ve canlı dosyalar doğrulandı.");
  }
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
    if (process.argv[3] !== "Yayımla") {
      console.log("Yayın iptal edildi.");
      break;
    }
    try {
      await deploy();
    } catch (error) {
      if (ci) console.error("::error::Yayın durdu. Aşama: " + releaseStage);
      throw error;
    }
    break;
  default:
    throw Error("Bilinmeyen komut");
}
