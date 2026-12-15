const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const read = (file) => fs.readFileSync(path.join(__dirname, file), "utf8");
const files = {};
for (const [url, file, type] of [
  ["/", "index.html", "text/html"],
  ["/app.js", "app.js", "text/javascript"],
  ["/style.css", "style.css", "text/css"],
]) {
  const body = read("../" + file);
  if (type === "text/javascript") new Function(body);
  const hash = createHash("sha256").update(body).digest("hex");
  files[url] = [type, body, '"' + hash + '"'];
}
const bundle =
  "const files=" + JSON.stringify(files) + "\n" + read("public-api.mjs");
fs.writeFileSync(path.join(__dirname, "public-worker.mjs"), bundle);
