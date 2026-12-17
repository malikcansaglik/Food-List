import { execFileSync } from "node:child_process";
import { mkdirSync, copyFileSync, writeFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const repo = "malikcansaglik/Food-List";
const name = "yemek-listem-preview";
const liveName = "yemek-listem";
const url = "https://yemek-listem-preview.malikcan-saglik.workers.dev/";
const { GITHUB_ACTIONS, GITHUB_REPOSITORY, GITHUB_REF, GITHUB_EVENT_NAME, GITHUB_TOKEN,
  PREVIEW_SHA, PREVIEW_ACCESS_PASSWORD: password, CLOUDFLARE_ACCOUNT_ID: account,
  CLOUDFLARE_API_TOKEN: token } = process.env;
if (GITHUB_ACTIONS !== "true" || GITHUB_REPOSITORY !== repo || GITHUB_REF !== "refs/heads/main" ||
    !["workflow_run", "workflow_dispatch"].includes(GITHUB_EVENT_NAME) || !GITHUB_TOKEN ||
    !/^[a-f0-9]{40}$/.test(PREVIEW_SHA || ""))
  throw Error("Yalnızca yetkili main önizleme akışı çalışabilir.");
if (!password) {
  if (GITHUB_EVENT_NAME === "workflow_dispatch") throw Error("PREVIEW_ACCESS_PASSWORD gizli değişkeni eksik.");
  console.log("Önizleme henüz etkin değil: PREVIEW_ACCESS_PASSWORD ekle.");
  process.exit(0);
}
if (!/^[\x21-\x7e]{32,128}$/.test(password))
  throw Error("Önizleme parolası 32–128 ASCII karakter olmalı.");
if (!/^[a-f0-9]{32}$/i.test(account || "") || !token) throw Error("Cloudflare yetkisi eksik.");
const git = args => execFileSync("git", args, {encoding: "utf8"}).trim();
if (git(["rev-parse", "HEAD"]) !== PREVIEW_SHA || git(["status", "--porcelain"]))
  throw Error("Önizleme çalışma alanı eşleşmiyor.");

async function getJson(endpoint, auth, options = {}) {
  const response = await fetch(endpoint, {
    ...options, headers: {Authorization: "Bearer " + auth, Accept: "application/json",
      "Content-Type": "application/json", Connection: "close"}, signal: AbortSignal.timeout(30000),
  });
  if (options.allowMissing && response.status === 404) return null;
  if (!response.ok) throw Error(new URL(endpoint).hostname + " HTTP " + response.status);
  return response.json();
}
const github = path => getJson("https://api.github.com/repos/" + repo + path, GITHUB_TOKEN);
async function checkMain() {
  if ((await github("/git/ref/heads/main")).object.sha !== PREVIEW_SHA)
    throw Error("Main ilerledi. Eski önizleme dağıtılmadı.");
}
await checkMain();
const runs = await github("/actions/workflows/test.yml/runs?branch=main&head_sha=" + PREVIEW_SHA + "&per_page=20");
if (!runs.workflow_runs?.some(r => r.head_sha === PREVIEW_SHA && r.head_branch === "main" && r.status === "completed" && r.conclusion === "success"))
  throw Error("Bu main commit için başarılı test yok.");

const cfApi = "https://api.cloudflare.com/client/v4/accounts/" + account;
const cf = async (path, opts) => {
  const result = await getJson(cfApi + path, token, opts);
  if (result === null) return null;
  if (!result.success) throw Error("Cloudflare API kontrolü başarısız.");
  return result.result;
};
const wrangler = (args, capture = false) => execFileSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", ...args], {
  encoding: "utf8", stdio: capture ? ["ignore","pipe","inherit"] : "inherit",
  env: {...process.env, WRANGLER_SEND_METRICS: "false"},
});
const databases = () => JSON.parse(wrangler(["d1","list","--json"], true));
let list = databases();
const find = target => list.filter(d => d.name === target && d.uuid);
const production = find(liveName);
if (production.length !== 1) throw Error("Mevcut canlı D1 kimliği doğrulanamadı.");
const existing = await cf("/workers/scripts/" + name + "/settings", {allowMissing: true});
let preview = find(name);
if (!preview.length) {
  if (existing) throw Error("Mevcut önizleme Worker için ayrı D1 bulunamadı.");
  await checkMain();
  await cf("/d1/database", {method:"POST", body: JSON.stringify({name})});
  list = databases();
  preview = find(name);
}
if (preview.length !== 1 || preview[0].uuid === production[0].uuid)
  throw Error("Önizleme ve canlı D1 ayrımı doğrulanamadı.");
const id = preview[0].uuid;
const checkBinding = settings => {
  const bindings = settings?.bindings?.filter(b => b.type === "d1") || [];
  if (bindings.length !== 1 || bindings[0].name !== "PREVIEW_DB" ||
      (bindings[0].database_id ?? bindings[0].id) !== id)
    throw Error("Önizleme Worker farklı D1'e bağlı. İşlem durdu.");
};
if (existing) checkBinding(existing);
mkdirSync(".local/preview-migrations", {recursive: true});
writeFileSync(".local/preview-migrations/0000-marker.sql",
  "CREATE TABLE food_list_preview_marker (purpose TEXT PRIMARY KEY); INSERT INTO food_list_preview_marker VALUES ('food-list-preview');\n");
for (const [i, file] of ["public-schema.sql","001-authors.sql","002-author-cleanup.sql","003-recovery.sql","004-members.sql","005-recipes.sql","preview-seed.sql"].entries())
  copyFileSync("cloud/" + file, ".local/preview-migrations/" + String(i + 1).padStart(4,"0") + "-" + file);
const config = ".local/wrangler.preview.json";
writeFileSync(config, JSON.stringify({
  name, account_id: account, main:"../cloud/preview-worker.mjs", compatibility_date:"2025-12-01",
  workers_dev:true, preview_urls:false, keep_vars:false,
  vars:{PREVIEW_COMMIT:PREVIEW_SHA},
  assets:{directory:"../assets",binding:"ASSETS",run_worker_first:true},
  d1_databases:[{binding:"PREVIEW_DB",database_name:name,database_id:id,migrations_dir:"preview-migrations"}],
}, null, 2));
const query = sql => {
  const result = JSON.parse(wrangler(["d1","execute","PREVIEW_DB","--remote","--config",config,"--json","--command",sql],true))[0];
  if (!result?.success) throw Error("Önizleme D1 kontrolü başarısız.");
  return result.results;
};
const tables = query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' AND name NOT GLOB '_cf_*' AND name <> 'd1_migrations'");
if (tables.length && !tables.some(t => t.name === "food_list_preview_marker"))
  throw Error("İşaretsiz bir veritabanına önizleme verisi yazılamaz.");
if (tables.some(t => t.name === "food_list_preview_marker") &&
    !query("SELECT purpose FROM food_list_preview_marker WHERE purpose='food-list-preview'").length)
  throw Error("Önizleme veri tabanı işareti geçersiz.");
await checkMain();
wrangler(["d1","migrations","apply","PREVIEW_DB","--remote","--config",config]);
if (!query("SELECT purpose FROM food_list_preview_marker WHERE purpose='food-list-preview'").length)
  throw Error("Önizleme işareti bulunamadı.");
query("SELECT revision FROM kitchen UNION ALL SELECT id FROM members LIMIT 0");
execFileSync(process.execPath, ["cloud/public.cjs"], {stdio:"inherit"});
const secretFile = resolve(".local/preview-secrets.json");
try {
  writeFileSync(secretFile, JSON.stringify({PREVIEW_ACCESS_PASSWORD:password}), {mode:0o600,flag:"wx"});
  await checkMain();
  wrangler(["deploy","--config",config,"--secrets-file",secretFile]);
} finally { rmSync(secretFile, {force:true}); }
checkBinding(await cf("/workers/scripts/" + name + "/settings"));
const auth = "Basic " + Buffer.from("preview:" + password).toString("base64");
let checked = false;
for (let i=0; i<4 && !checked; i++) {
  if (i) await wait(5000);
  try {
    const denied = await fetch(url, {signal:AbortSignal.timeout(15000),cache:"no-store"});
    const media = await fetch(url+"media/ramen.jpg",{signal:AbortSignal.timeout(15000),cache:"no-store"});
    const page = await fetch(url,{headers:{Authorization:auth},signal:AbortSignal.timeout(15000),cache:"no-store"});
    const state = await fetch(url,{method:"POST",headers:{Authorization:auth,Origin:new URL(url).origin,"X-Listem":"1","Content-Type":"application/json"},body:JSON.stringify({a:"state"}),signal:AbortSignal.timeout(15000)});
    checked = denied.status === 401 && media.status === 401 && page.ok &&
      page.headers.get("X-Food-List-Preview") === PREVIEW_SHA &&
      page.headers.get("X-Robots-Tag") === "noindex, nofollow" &&
      (await page.text()).includes("ÖNİZLEME") && state.ok && Array.isArray((await state.json()).recipes);
  } catch { /* Retry only read-only verification. */ }
}
if (!checked) throw Error("Önizleme erişim veya sürüm doğrulaması başarısız.");
console.log("PREVIEW PASS", url, PREVIEW_SHA);
