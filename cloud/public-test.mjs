import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import worker from "./public-worker.mjs";
const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("./public-schema.sql", import.meta.url), "utf8"));
const queries = [];
const env = {
  DB: {
    prepare(sql) {
      const statement = db.prepare(sql);
      function bind(...args) {
        return {
          bind,
          first() {
            queries.push(sql);
            return statement.get(...args);
          },
          all() {
            queries.push(sql);
            return { results: statement.all(...args) };
          },
        };
      }
      return bind();
    },
  },
};
const origin = "https://example.org";
const send = (body) =>
  worker.fetch(
    new Request(origin, {
      method: "POST",
      headers: { Origin: origin, "X-Listem": "1" },
      body: JSON.stringify({ delta: true, ...body }),
    }),
    env,
  );
const data = {
  title: "Deneme",
  author: "Gizem Nur Tülü",
  cat: "Çorba",
  steps: ["Karıştır"],
  ing: [["Su", "1", "bardak"]],
};
for (const payload of [
  { a: "save", data: {} },
  { a: "save", data: { ...data, photo: "bad" } },
  { a: "delete", id: -1 },
  { a: "chat" },
]) {
  assert.equal((await send(payload)).status, 400);
}
assert.equal(queries.length, 0);
const asset = await worker.fetch(new Request(origin + "/app.js"), env);
assert.equal(
  (
    await worker.fetch(
      new Request(origin + "/app.js", {
        headers: { "If-None-Match": asset.headers.get("etag") },
      }),
      env,
    )
  ).status,
  304,
);
const { recipe } = await (await send({ a: "save", data })).json();
const id = recipe.id;
assert.equal((await (await send({ a: "react", id })).json()).fav, true);
assert.equal(
  (await (await send({ a: "save", id, data })).json()).recipe.fav,
  true,
);
assert.equal((await (await send({ a: "delete", id })).json()).deleted, id);
assert.equal((await send({ a: "delete", id })).status, 404);
assert.equal(queries.length, 5);
assert(!queries.some((q) => q.startsWith("SELECT")));
console.log("API PASS");
if (process.argv.includes("--ui")) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      viewport: { width: 360, height: 780 },
    });
    page.setDefaultTimeout(3500);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", async (route) => {
      const request = route.request();
      if (new URL(request.url()).origin !== origin) return route.abort();
      const response =
        request.method() === "POST"
          ? await send(request.postDataJSON())
          : await worker.fetch(new Request(request.url()), env);
      await route.fulfill({
        status: response.status,
        headers: Object.fromEntries(response.headers),
        body: await response.text(),
      });
    });
    await page.goto(origin);
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    await click("+ Tarif ekle");
    const fill = (name, value) => page.fill('[name="' + name + '"]', value);
    await fill("title", data.title);
    await fill("author", data.author);
    assert.equal(await page.locator("[name=desc]").count(), 0);
    await fill("cat", data.cat);
    await fill("steps", "Hazırla");
    await page.fill(".item input:first-child", "Su");
    assert(
      await page
        .locator("dialog")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
    await click("Kaydet");
    await click("Çorba");
    assert.equal(await page.innerText("article .byline strong"), data.author);
    await click("Deneme favorisi");
    await page.waitForSelector("article [aria-pressed=true]");
    assert.equal(await page.locator(".tags .active").innerText(), "Çorba");
    await click("Favoriler");
    await click("Tarifi gör →");

    const ingredient = page.locator("dialog input[type=checkbox]").first();
    await ingredient.check();
    await click("★ Favoride");
    await page.waitForSelector("#detailFavorite[aria-pressed=false]");
    assert(await ingredient.isChecked());
    await click("Düzenle");
    assert.equal(await page.inputValue("[name=author]"), data.author);
    await fill("title", "Yeni tarif");
    await click("Kaydet");
    await page.getByText("Yeni tarif", { exact: true }).waitFor();
    await page.fill(".search", "su");
    await click("Tarifi gör →");
    page.once("dialog", (dialog) => dialog.accept());
    await click("Sil");
    await page.waitForSelector("article", { state: "detached" });
    assert.equal(queries.filter((q) => q.startsWith("SELECT")).length, 1);
    assert.deepEqual(errors, []);
    console.log("UI PASS");
  } finally {
    await browser.close();
  }
}
db.close();
