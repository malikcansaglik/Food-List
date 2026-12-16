import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { localDatabase } from "./local-db.mjs";
import worker, { maxBytes, backfillAuthors } from "./public-worker.mjs";
const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("./public-schema.sql", import.meta.url), "utf8"));
db.exec(readFileSync(new URL("./001-authors.sql", import.meta.url), "utf8"));
db.exec(readFileSync(new URL("./002-author-cleanup.sql", import.meta.url), "utf8"));
const queries = [];
const env = { DB: localDatabase(db, (sql) => queries.push(sql)) };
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
assert.equal((await send({ a: "save", padding: "ş".repeat(maxBytes / 2) })).status, 413);
assert.equal((await worker.fetch(new Request(origin, { method: "POST" }), env)).status, 403);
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
assert.equal(queries.length, 7);
assert(!queries.some((q) => q.includes("FROM kitchen k")));
queries.length = 0;
const legacy = await (await send({ a: "save", data, delta: false })).json();
assert.equal(legacy.recipes.length, 1);
assert.equal(queries.length, 3);
const second = await (await send({ a: "save", data })).json();
const snapshot = await (await send({ a: "state" })).json();
assert.deepEqual(snapshot.recipes, [second.recipe, ...legacy.recipes]);
for (const item of snapshot.recipes) await send({ a: "delete", id: item.id });
queries.length = 0;
const migrationDb = new DatabaseSync(":memory:");
migrationDb.exec(readFileSync(new URL("./public-schema.sql", import.meta.url), "utf8"));
const seed = migrationDb.prepare("INSERT INTO kitchen(data, fav) VALUES (?, ?)");
for (const author of ["Gizem Tülü", " GİZEM   TÜLÜ ", "Gizem Tulu", undefined])
  seed.run(JSON.stringify({ ...data, author }), 1);
const original = migrationDb.prepare("SELECT id, data, fav FROM kitchen").all();
migrationDb.exec(readFileSync(new URL("./001-authors.sql", import.meta.url), "utf8"));
const migration = localDatabase(migrationDb);
await backfillAuthors(migration);
await backfillAuthors(migration);
assert.deepEqual(migrationDb.prepare("SELECT id, data, fav FROM kitchen").all(), original);
const people = migrationDb.prepare("SELECT slug FROM authors ORDER BY id").all();
assert.equal(people.length, 3);
assert.equal(people[0].slug, "gizem-tulu");
assert.match(people[1].slug, /^gizem-tulu-[a-f0-9]+$/);
assert.equal(people[2].slug, "malikcan-saglik");
assert.deepEqual(migrationDb.prepare("PRAGMA foreign_key_check").all(), []);
migrationDb.close();

const saveAs = async (authorChoice) => (await (await send({
  a: "save", data: { ...data, authorChoice },
})).json()).recipe;
const first = await saveAs("");
const other = await saveAs("+");
assert.notEqual(first.authorSlug, other.authorSlug);
const repeat = await saveAs(other.authorSlug);
assert.equal(repeat.authorSlug, other.authorSlug);
assert.equal((await send({ a: "save", data: { ...data, authorChoice: "missing" } })).status, 400);
for (const item of [first, other, repeat]) await send({ a: "delete", id: item.id });
const authorCount = () => db.prepare("SELECT count(*) AS n FROM authors").get().n;
assert.equal(authorCount(), 0);
const shared = await saveAs("");
const sibling = await saveAs(shared.authorSlug);
await send({ a: "delete", id: shared.id });
assert.equal(authorCount(), 1);
const moved = await send({
  a: "save", id: sibling.id, data: { ...data, author: "Yeni kişi" },
});
assert.equal(moved.status, 200);
assert.equal(authorCount(), 1);
assert.equal(db.prepare("SELECT name FROM authors").get().name, "Yeni kişi");
await send({ a: "delete", id: sibling.id });
assert.equal(authorCount(), 0);
const restored = await saveAs("");
assert.equal(restored.authorSlug, first.authorSlug);
await send({ a: "delete", id: restored.id });
queries.length = 0;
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
    assert.equal(queries.filter((q) => q.includes("FROM kitchen k")).length, 1);
    await page.locator("article .byline").click();
    const profile = origin + "/tarif-sahibi/gizem-nur-tulu";
    assert.equal(page.url(), profile);
    await page.reload();
    await page.locator("article").waitFor();
    await click("Favoriler");
    assert.equal(page.url(), origin + "/favoriler");
    await page.goBack();
    await page.locator("article").waitFor();
    assert.equal(page.url(), profile);
    await page.goto(origin + "/#/tarif-sahibi/gizem%20nur%20t%C3%BCl%C3%BC");
    await page.waitForURL(profile);
    await click("Tarifi gör →");
    page.once("dialog", (dialog) => dialog.accept());
    await click("Sil");
    await page.waitForURL(origin + "/");
    assert.equal(await page.locator("article").count(), 0);
    await page.goto(profile);
    await page.waitForURL(origin + "/");
    await page.locator("#toast").waitFor();
    assert.deepEqual(errors, []);
    console.log("UI PASS");
  } finally {
    await browser.close();
  }
}
db.close();
