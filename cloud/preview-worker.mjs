import app from "./public-worker.mjs";

const previewHeaders = {"Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer"};
const digest = async value => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
async function authorized(request, password) {
  if (!/^[\x21-\x7e]{32,128}$/.test(password || "")) return false;
  const header = request.headers.get("Authorization") || "";
  if (!header.startsWith("Basic ") || header.length > 512) return false;
  try {
    const [a, b] = await Promise.all([digest(atob(header.slice(6))), digest("preview:" + password)]);
    return a.reduce((diff, value, i) => diff | (value ^ b[i]), 0) === 0;
  } catch { return false; }
}
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === "/robots.txt") return new Response("User-agent: *\nDisallow: /\n", {headers: {...previewHeaders, "Content-Type": "text/plain"}});
    if (!await authorized(request, env.PREVIEW_ACCESS_PASSWORD))
      return new Response("Food List önizleme", {status: 401, headers: {...previewHeaders, "WWW-Authenticate": 'Basic realm="Food List Preview", charset="UTF-8"'}});
    if (!env.PREVIEW_DB) return new Response("Önizleme veritabanı eksik.", {status: 503, headers: previewHeaders});
    if (path === "/sitemap.xml") return new Response(null, {status: 404, headers: previewHeaders});
    const clean = new Headers(request.headers);
    clean.delete("Authorization");
    clean.delete("If-None-Match");
    const forwarded = new Request(request, {headers: clean});
    // Never forward live bindings, credentials or Gemini keys.
    const response = path.startsWith("/media/") && env.ASSETS
      ? await env.ASSETS.fetch(forwarded)
      : await app.fetch(forwarded, {DB: env.PREVIEW_DB, ADMIN_SETUP_CODE: env.PREVIEW_ACCESS_PASSWORD});
    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(previewHeaders)) headers.set(key, value);
    headers.set("X-Food-List-Preview", env.PREVIEW_COMMIT || "preview");
    headers.delete("ETag");
    if (response.ok && request.method === "GET" && headers.get("Content-Type")?.startsWith("text/html")) {
      const html = (await response.text()).replace(/<header(?:\s[^>]*)?>/i, tag =>
        '<div role="status" style="background:#f7e6ae;color:#412f0b;text-align:center;padding:8px;font:600 14px system-ui">ÖNİZLEME · Yalnızca deneme verileri · Canlı site değil</div>' + tag);
      headers.delete("Content-Length");
      return new Response(html, {status: response.status, headers});
    }
    return new Response(response.body, {status: response.status, headers});
  },
};
