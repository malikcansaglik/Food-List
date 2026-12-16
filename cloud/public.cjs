const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const read = (file) => fs.readFileSync(path.join(__dirname, file), "utf8");
const files = {};
for (const [url, file, type] of [
  ["/", "index.html", "text/html"],
  ["/food.js", "food.js", "text/javascript"],
  ["/nutrition.js", "nutrition.js", "text/javascript"],
  ["/recipe-tools.js", "recipe-tools.js", "text/javascript"],
  ["/recipe-editor.js", "recipe-editor.js", "text/javascript"],
  ["/account.js", "account.js", "text/javascript"],
  ["/app.js", "app.js", "text/javascript"],
  ["/style.css", "style.css", "text/css"],
]) {
  const body = read("../" + file);
  if (type === "text/javascript") new Function(body);
  const hash = createHash("sha256").update(body).digest("hex");
  files[url] = [type, body, '"' + hash + '"'];
}
// Local helpers are not Worker entry points.
const api = read("public-api.mjs").replace(/^export (?=(?:const|function|async function) )/gm, "");
const bundle =
  "const files=" + JSON.stringify(files) + "\n" + [read("auth.js"), read("../food.js"), read("gemini.js"), read("seo.js"), api].join("\n");
fs.writeFileSync(path.join(__dirname, "public-worker.mjs"), bundle);
