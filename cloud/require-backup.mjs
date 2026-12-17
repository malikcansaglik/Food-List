import { execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";

const api = "https://api.github.com/repos/malikcansaglik/Food-List/actions";
const ci = process.env.GITHUB_ACTIONS === "true";
const credential = ci ? "" : execFileSync("git", ["credential", "fill"], {
  input: "protocol=https\nhost=github.com\nusername=malikcansaglik\n\n",
  encoding: "utf8", env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
});
const token = ci ? process.env.GITHUB_TOKEN : credential.match(/^password=(.+)$/m)?.[1];
if (!token) throw Error("GitHub oturumu gerekli.");

async function request(path, options = {}) {
  const response = await fetch(api + path, {
    ...options, signal: AbortSignal.timeout(30000), headers: {
      Authorization: "Bearer " + token, "Content-Type": "application/json",
      Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2026-03-10",
    },
  });
  if (!response.ok) throw Error("GitHub Actions HTTP " + response.status);
  if (response.status !== 204) return response.json();
}

const workflow = "/workflows/backup.yml";
const dispatch = await request(workflow + "/dispatches", {
  method: "POST", body: JSON.stringify({ ref: "main" }),
});
const id = dispatch?.workflow_run_id;
if (!Number.isSafeInteger(id) || id <= 0)
  throw Error("GitHub yedek çalıştırma kimliğini döndürmedi. Yayın durdu.");
for (let i = 0; i < 100; i++) {
  await wait(10000);
  const run = await request("/runs/" + id);
  if (ci && (run.head_sha !== process.env.GITHUB_SHA || run.head_branch !== "main"))
    throw Error("Yedek farklı bir commit için başlatıldı. Yayın durdu.");
  if (run.status !== "completed") continue;
  const { artifacts } = await request("/runs/" + id + "/artifacts");
  if (run.conclusion === "success" && artifacts.some(item =>
    item.name === "yemek-listem-" + id && !item.expired && item.size_in_bytes > 412
  )) {
    console.log("GitHub yedeği doğrulandı", run.html_url);
    process.exit(0);
  }
  throw Error("GitHub yedeği başarısız. Yayın durdu. " + run.html_url);
}
throw Error("GitHub yedeği zamanında doğrulanamadı. Yayın durdu.");
