import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { localDatabase } from "./local-db.mjs";
import worker from "./public-worker.mjs";
import { maxBytes, backfillAuthors } from "./public-api.mjs";
const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("./public-schema.sql", import.meta.url), "utf8"));
db.exec(readFileSync(new URL("./001-authors.sql", import.meta.url), "utf8"));
db.exec(readFileSync(new URL("./002-author-cleanup.sql", import.meta.url), "utf8"));
db.exec(readFileSync(new URL("./003-recovery.sql", import.meta.url), "utf8"));
db.exec(readFileSync(new URL("./004-members.sql", import.meta.url), "utf8"));
db.exec(readFileSync(new URL("./005-recipes.sql", import.meta.url), "utf8"));
const queries = [];
const env = { ADMIN_SETUP_CODE: crypto.randomUUID(), DB: localDatabase(db, sql => {
  if (!sql.includes("FROM member_sessions")) queries.push(sql);
}) };
let cookie = "";
const origin = "https://example.org";
const send = (body) =>
  worker.fetch(
    new Request(origin, {
      method: "POST",
      headers: { Cookie: cookie, Origin: origin, "X-Listem": "1" },
      body: JSON.stringify({ delta: true, ...body }),
    }),
    env,
  );
const credentials = { username: "tester", salt: crypto.randomUUID(), proof: "a".repeat(64), name: "Test Admin" };
const signup = await send({ a: "register", ...credentials, setup: env.ADMIN_SETUP_CODE });
assert.equal(signup.status, 200);
cookie = signup.headers.get("Set-Cookie").split(";")[0];
queries.length = 0;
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
{
  const queryStart = queries.length;
  const get = (path, method = "GET") => worker.fetch(new Request(origin + path, {method}), env);
  const listing = await get("/");
  assert.equal(listing.headers.get("X-Robots-Tag"), "index, follow");
  assert.match((await get("/favoriler")).headers.get("X-Robots-Tag"), /noindex/);
  const link = "/tarif/" + recipe.id;
  assert.equal((await get(link, "HEAD")).status, 200);
  assert.match(await (await get("/robots.txt")).text(), /Sitemap:/);
  assert.ok((await (await get("/sitemap.xml")).text()).includes(link));
  const html = await (await get(link)).text();
  assert.ok(html.includes('rel="canonical"') && html.includes('application/ld+json'));
  assert.ok(html.includes("<li>Karıştır</li>") && !html.includes(data.author));
  assert.equal((await get("/tarif/999999")).status,404);
  queries.splice(queryStart);
}
const id = recipe.id;
assert.equal((await (await send({ a: "react", id })).json()).fav, true);
assert.equal(
  (await (await send({ a: "save", id, data })).json()).recipe.fav,
  true,
);
assert.equal((await (await send({ a: "delete", id })).json()).deleted, id);
assert.equal((await send({ a: "delete", id })).status, 404);
assert.equal(queries.filter(q => q.includes("json_remove(k.data")).length, 1);
assert.equal(queries.length, 10);
assert(!queries.some((q) => q.includes("ORDER BY k.id DESC")));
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
const assigned = migrationDb.prepare("SELECT author_id FROM kitchen ORDER BY id").all();
assert.deepEqual(assigned.map(row => row.author_id), [1, 1, 2, 3]);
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
const authorCount = () => db.prepare("SELECT count(*) AS n FROM authors WHERE member_id IS NULL").get().n;
assert.equal(authorCount(), 0);
// A deleted recipe cannot be edited into an orphaned author.
assert.equal((await send({ a: "save", id: 99999, data })).status, 404);
assert.equal(authorCount(), 0);
db.exec("CREATE TRIGGER fail_save BEFORE INSERT ON kitchen BEGIN SELECT RAISE(ABORT, 'test'); END");
assert.equal((await send({ a: "save", data })).status, 500);
assert.equal(authorCount(), 0);
db.exec("DROP TRIGGER fail_save");
const shared = await saveAs("");
for (const favorite of [true, true, false, false]) {
  const result = await send({ a: "react", id: shared.id, favorite });
  assert.equal((await result.json()).fav, favorite);
}
assert.equal((await send({ a: "react", id: shared.id, favorite: "false" })).status, 400);
const sibling = await saveAs(shared.authorSlug);
await send({ a: "delete", id: shared.id });
assert.equal(authorCount(), 1);
const moved = await send({
  a: "save", id: sibling.id, data: { ...data, author: "Yeni kişi" },
});
assert.equal(moved.status, 200);
assert.equal((await moved.json()).recipe.authorSlug, "yeni-kisi");
assert.equal(authorCount(), 1);
assert.equal(db.prepare("SELECT name FROM authors WHERE member_id IS NULL").get().name, "Yeni kişi");
await send({ a: "delete", id: sibling.id });
assert.equal(authorCount(), 0);
const restored = await saveAs("");
assert.equal(restored.authorSlug, first.authorSlug);
await send({ a: "delete", id: restored.id });
queries.length = 0;
const photo = "data:image/png;base64,AQID";
const saved = (await (await send({ a: "save", light: true,
  data: { ...data, cat: "  çORBA ", photo } })).json()).recipe;
assert.equal(saved.cat, "Çorba");
const image = await worker.fetch(new Request(origin + saved.photo), env);
assert.deepEqual([...new Uint8Array(await image.arrayBuffer())], [1, 2, 3]);
const editRequest = { a: "save", id: saved.id, revision: saved.revision,
  data: { ...data, keepPhoto: true } };
assert.equal((await send(editRequest)).status, 200);
assert.equal((await send(editRequest)).status, 409);
assert.equal((await send({ a: "delete", id: saved.id, revision: 1 })).status, 409);
const recycle = async () => (await send({ a: "delete", id: saved.id })).json();
const trash = await recycle();
const restore = token => send({ a: "restore", id: saved.id, token });
assert.equal((await restore(crypto.randomUUID())).status, 409);
const recovered = (await (await restore(trash.token)).json()).recipes[0];
assert.equal(recovered.photo, photo);
assert.equal(recovered.id, saved.id);
assert.equal((await restore(trash.token)).status, 409);
const expired = await recycle();
db.exec("UPDATE recipe_trash SET expires=0");
assert.equal((await restore(expired.token)).status, 409);
await worker.scheduled({}, env);
assert.equal(db.prepare("SELECT count(*) AS n FROM recipe_trash").get().n, 0);
queries.length = 0;
{
// Reusing the same operation id, including concurrent retries, must create one row.
const operation = { a: "save", requestId: crypto.randomUUID(), data: { ...data, author: "Şule" } };
const attempts = await Promise.all([send(operation), send(operation)]);
assert.deepEqual(attempts.map(r => r.status).sort(), [200, 409]);
const original = (await attempts.find(r => r.ok).json()).recipe;
assert.equal((await send(operation)).status, 409);
assert.equal(db.prepare("SELECT count(*) AS n FROM kitchen").get().n, 1);
const deletion = await (await send({ a: "delete", id: original.id })).json();
const other = (await (await send({ a: "save", data: { ...data, author: "Sule" } })).json()).recipe;
assert.equal(other.authorSlug, original.authorSlug);
const returned = await send({ a: "restore", id:original.id, token:deletion.token });
assert.equal(returned.status, 200);
const recoveredRows = (await returned.json()).recipes;
assert.equal(recoveredRows.find(r => r.id === original.id).author, "Şule");
assert.equal(new Set(recoveredRows.map(r => r.authorSlug)).size, 2);
for (const r of recoveredRows) await send({a:"delete",id:r.id});
queries.length = 0;
}
{
  const steps = ["a".repeat(1025)];
  const { recipe } = await (await send({a:"save",data:{...data,steps}})).json();
  const compact = (await (await send({a:"state",light:true,compact:true})).json()).recipes[0];
  assert.equal(compact.stepCount,1);
  assert.equal(compact.steps,undefined);
  const full = await (await send({a:"state", light:true})).json();
  assert.deepEqual(full.recipes[0].steps, steps);
  const withPhoto = await (await send({a:"state", compact:true})).json();
  assert.equal(withPhoto.recipes[0].stepCount, 1);
  assert.equal(withPhoto.recipes[0].steps, undefined);
  assert.equal(withPhoto.recipes[0].photo, recipe.photo);
  const details = {a:"steps",id:recipe.id,revision:recipe.revision};
  assert.deepEqual((await (await send(details)).json()).steps,steps);
  assert.equal((await send({...details,revision:99})).status,409);
  await send({a:"delete",id:recipe.id});
  queries.length = 0;
}
{
  const input = {...data, ing: [["Tuz, karabiber", "", ""], ["1,5 g tuz, 2 diş sarımsak", "", ""], ["Lahana, havuç", "1", "bardak"]]};
  const {recipe: split} = await (await send({a:"save", data:input})).json();
  assert.deepEqual(split.ing, [["Tuz","",""],["karabiber","",""],["tuz","1,5","g"],["sarımsak","2","diş"],["Lahana, havuç","1","bardak"]]);
  const html = await (await worker.fetch(new Request(origin + "/tarif/" + split.id), env)).text();
  assert.ok(html.includes("<li>Tuz</li>") && html.includes("<li>Karabiber</li>"));
  await send({a:"delete",id:split.id});
  const sample = {...data, ing:[["Lahana, havuç","40","g"],["Mantar","50","g"],["Un","0,38","kaşık"]]};
  const {recipe: grouped} = await (await send({a:"save",data:sample})).json();
  const publicHtml = await (await worker.fetch(new Request(origin + "/tarif/" + grouped.id),env)).text();
  assert.ok(publicHtml.includes("<li>Lahana · Diğer ölçülere bak</li>"));
  assert.ok(publicHtml.includes("<li>Mantar · 3 adet</li>"));
  assert.ok(publicHtml.includes("<li>Un · Yaklaşık üçte bir kaşık</li>"));
  assert.ok(publicHtml.includes("<li>Ortak ölçü: Lahana, havuç · 40 g</li>"));
  await send({a:"delete",id:grouped.id});
}
// Exercise the Worker transport without sending recipes or credentials externally.
const realFetch = globalThis.fetch;
{
  const account = (await (await send({a:"state"})).json()).user.id;
  const dish = {title:"Domates Çorbası", ingredients:["Domates", "Tuz"]};
  const request = {a:"generatePhoto", account, data:{...dish, author:"private", photo:"private"}};
  assert.equal((await send({...request, account:null})).status, 401);
  assert.equal((await send(request)).status, 503);
  const before = db.prepare("SELECT * FROM kitchen").all();
  try {
    env.GEMINI_API_KEY = "test-only";
    let sent;
    globalThis.fetch = async (url, options) => {
      sent = {url, ...JSON.parse(options.body)};
      return Response.json({candidates:[{finishReason:"STOP",content:{parts:[
        {inlineData:{mimeType:"image/webp", data:"YWJj"}}
      ]}}]});
    };
    assert.equal((await send({...request, data:{...dish,ingredients:[]}})).status, 400);
    assert.equal((await send({...request, id:999999, revision:1})).status, 409);
    assert.equal((await (await send(request)).json()).photo, "data:image/webp;base64,YWJj");
    assert.match(sent.url, /gemini-2.5-flash-image:generateContent$/);
    assert.equal(sent.generationConfig.imageConfig.aspectRatio, "1:1");
    const prompt = sent.contents[0].parts[0].text;
    assert.ok(prompt.includes("No close-up") && prompt.endsWith(JSON.stringify(dish)) && !prompt.includes("private"));
    globalThis.fetch = async () => Response.json({candidates:[]});
    assert.equal((await send(request)).status, 502);
    globalThis.fetch = async () => new Response(null, {status:429});
    assert.equal((await send(request)).status, 502);
    assert.equal((await send(request)).status, 429);
    assert.deepEqual(db.prepare("SELECT * FROM kitchen").all(), before);
    db.prepare("DELETE FROM auth_limits WHERE bucket=?").run("dish-photo:" + account);
    db.prepare("UPDATE auth_limits SET attempts=20 WHERE bucket LIKE 'dish-day:%'").run();
    assert.equal((await send(request)).status, 429);
  } finally {
    globalThis.fetch = realFetch;
    delete env.GEMINI_API_KEY;
  }
}
let calls = 0;
try {
  env.GEMINI_API_KEY = "test-only";
  globalThis.fetch = async (url, options) => {
    calls++;
    assert.equal(options.headers["x-goog-api-key"], "test-only");
    const payload = JSON.parse(JSON.parse(options.body).contents[0].parts[0].text);
    assert.deepEqual(Object.keys(payload), ["title", "steps", "ing", "missing"]);
    assert.deepEqual(payload.missing, calls === 1 ? [1] : []);
    const directions = [
      ["Bir kaşık sıvı yağı tavaya ekleyin.", "2 yumurtayı kırıp karıştırın."],
      ["Karıştırın."],
      ["Pişirin."],
      ["3 yumurtayı kırın."],
    ];
    const answer = {
      title: "Deneme", steps: directions[calls - 1], names: payload.ing.map(row => row[0]),
      estimates: calls === 1 ? [[0, 200, 0, 0, 0, 0], [1, 300, 350, 10, 2, 73]] : [],
    };
    return Response.json({ candidates: [{ finishReason: "STOP",
      content: { parts: [{ text: JSON.stringify(answer) }] } }] });
  };
  const draft = { ...data, title: "deneme", steps: ["bir kaşık sıvı yağı tavaya at.", "2 yumurtayı kır ve karıştır."],
    ing: [["Yumurta", "1", "adet"], ["Test unu", "50", "g"]] };
  const added = (await (await send({ a: "save", data: draft })).json()).recipe;
  assert.deepEqual(added.steps, ["Bir kaşık sıvı yağı tavaya ekleyin.", "2 yumurtayı kırıp karıştırın."]);
  assert.deepEqual(added.estimates, { 1: [50, 350, 10, 2, 73] });
  const edited = (await (await send({ a: "save", id: added.id, revision: added.revision,
    data: { ...added, serv: "3", estimates: {} } })).json()).recipe;
  assert.deepEqual(edited.estimates, added.estimates);
  assert.equal(calls, 1);
  const cached = (await (await send({ a:"save", data: { ...draft, steps:["Karıştır."],
    ing:[["Test unu","100","g"],["Tuz","",""]] } })).json()).recipe;
  assert.deepEqual(cached.estimates, {0:[100,350,10,2,73]});
  assert.deepEqual(cached.steps, ["Karıştırın."]);
  assert.equal(calls, 2);
  await send({ a:"delete", id:cached.id });
  const local = (await (await send({a:"save", data:{...data,autoSteps:false,steps:["Pişir."],ing:[["Yumurta","1","adet"]]}})).json()).recipe;
  assert.deepEqual(local.steps, ["Pişirin."]);
  assert.equal(calls, 3);
  await send({ a:"delete", id:local.id });
  const unsafe = (await (await send({a:"save", data:{...data,steps:["2 yumurtayı kır."],ing:[["Yumurta","2","adet"]]}})).json()).recipe;
  assert.deepEqual(unsafe.steps, ["2 yumurtayı kır."]);
  assert.equal(calls, 4);
  await send({ a:"delete", id:unsafe.id });
  globalThis.fetch = async () => new Response("", { status: 429 });
  const fallback = await (await send({ a: "save", id: added.id, revision: edited.revision,
    data: { ...draft, ing: [["Başka un", "20", "g"]] } })).json();
  assert.ok(fallback.warning);
  assert.equal(fallback.recipe.estimates, undefined);
  assert.deepEqual(fallback.recipe.steps, draft.steps);
  const readSaved = () => db.prepare("SELECT data, revision, author_id, fav FROM kitchen WHERE id=?").get(added.id);
  // Previously processed legacy recipes may still contain a single paragraph.
  db.prepare("UPDATE kitchen SET data=json_set(data, '$.steps', json(?), '$.directionsEdited', json('true')) WHERE id=?")
    .run(JSON.stringify([draft.steps.join(" ")]), added.id);
  const before = readSaved();
  const listed = await (await send({a:"state"})).json();
  assert.deepEqual(listed.recipes.find(r => r.id === added.id).steps, draft.steps);
  const requests = [];
  let revised = ["Bir kaşık sıvı yağı tavaya ekleyin.", "3 yumurtayı kırıp karıştırın."];
  globalThis.fetch = async (_, options) => {
    requests.push(JSON.parse(JSON.parse(options.body).contents[0].parts[0].text));
    return Response.json({candidates:[{finishReason:"STOP", content:{
      parts:[{text:JSON.stringify({steps:revised})}]
    }}]});
  };
  await worker.scheduled({}, env);
  assert.deepEqual(JSON.parse(readSaved().data).steps, [draft.steps.join(" ")]);
  assert.equal(readSaved().revision, before.revision);
  db.prepare("UPDATE kitchen SET data=json_remove(data,'$.directionsAttempt') WHERE id=?").run(added.id);
  revised = added.steps;
  await worker.scheduled({}, env);
  await worker.scheduled({}, env);
  assert.equal(requests.filter(r => r.steps[0] === draft.steps[0]).length, 2);
  assert.deepEqual(requests.find(r => r.steps[0] === draft.steps[0]),
    {title:"", steps:draft.steps, ing:[], missing:[]});
  const after = readSaved();
  assert.equal(after.revision, before.revision + 1);
  assert.equal(after.author_id, before.author_id);
  assert.equal(after.fav, before.fav);
  assert.deepEqual(JSON.parse(after.data), {...JSON.parse(before.data), steps:revised, directionsEdited:2});
  await send({ a: "delete", id: added.id });
} finally {
  globalThis.fetch = realFetch;
  delete env.GEMINI_API_KEY;
}
console.log("API PASS");
if (process.argv.includes("--ui")) {
  queries.length = 0;
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: "chrome" });
  try {
    const page = await browser.newPage({
      viewport: { width: 360, height: 780 },
    });
    page.setDefaultTimeout(3500);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.context().addCookies([{
      name: "__Host-food", value: cookie.split("=")[1], url: origin,
      secure: true, httpOnly: true, sameSite: "Lax",
    }]);
    let imageCalls = 0;
    await page.route("**/*", async (route) => {
      const request = route.request();
      if (new URL(request.url()).origin !== origin) return route.abort();
      const path = new URL(request.url()).pathname;
      if (/^\/(media|fonts)\/[\w-]+\.(woff2|webp)$/.test(path))
        return route.fulfill({path:"assets" + path});
      if (request.method() === "POST" && request.postDataJSON().a === "generatePhoto") {
        if (imageCalls++) return route.fulfill({status:502, json:{error:"Görsel üretilemedi."}});
        const sample = readFileSync("assets/media/plates-0.webp").toString("base64");
        return route.fulfill({json:{photo:"data:image/webp;base64," + sample}});
      }
      const response =
        request.method() === "POST"
          ? await worker.fetch(new Request(origin, {
              method: "POST", headers: { Origin: origin, "X-Listem": "1",
                Cookie: (await request.allHeaders()).cookie || "" },
              body: request.postData(),
            }), env)
          : await worker.fetch(new Request(request.url()), env);
      await route.fulfill({
        status: response.status,
        headers: Object.fromEntries(response.headers),
        body: await response.text(),
      });
    });
    await page.goto(origin);
    await page.waitForSelector("#cards");
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    await page.evaluate(() => {
      const titles = ["Narlı Roka Salatası", "Limon Soslu Levrek", "Parmesanlı Bebek Patates", "Kremalı Domates Çorbası", "Tavuklu ve Sebzeli Ramen"];
      const cats = ["Salata", "Balık", "Garnitür", "Çorba", "Ramen", "Makarna", "Tavuk", "Et", "Sos"];
      recipes = [...dishSlots.keys()].map((id, i) => ({
        id: i+1, title: titles[i] || "Çok uzun bir tarif adı ile Türkçe karakterler ğüşİı",
        cat: cats[i % cats.length], source:{id, rows:[0]}, authorSlug:"test", serv:"2",
        author:"Test Yazarı", ing:[["Domates", "2", "adet"]], steps:["Hazırla."], fav:false,
      }));
      recipes.reverse();
      cards();
    });
    assert.equal(await page.locator(".cardPhoto .dish").count(), 15);
    assert.equal(await page.locator(".recipeLink").first().innerText(), "Narlı Roka Salatası");
    for (const width of [1440, 360]) {
      await page.setViewportSize({width, height:900});
      for (const shade of ["dark", "light"]) {
        await page.evaluate(async shade => {
          document.documentElement.dataset.shade = shade;
          await document.fonts.ready;
        }, shade);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll(".cardPhoto .dish")].every(el => Math.abs(el.offsetWidth - el.offsetHeight) <= 1)));
        if (process.env.EDITION_SHOTS) await page.screenshot({path:".local/edition-" + width + shade + ".jpg"});
      }
      await click("Liste görünümü");
      assert.equal(await page.locator(".collection article").count(), 15);
      await click("Galeri görünümü");
    }
    await page.setViewportSize({width:360,height:780});
    await page.evaluate(() => { recipes = [...recipeIndex.values()]; cards(); });
    await page.evaluate(() => {
      const recipe = {title:"Sebzeli ramen", cat:"Ramen", ing:[["Mantar","3","adet"]]};
      openBook([{...recipe,id:-11},{...recipe,id:-12,title:"İkinci tarif"}]);
    });
    await page.keyboard.press("ArrowRight");
    await page.locator(".turnFront").waitFor({state:"detached"});
    assert.equal(await page.innerText(".bookText h3"), "İkinci tarif");
    await click("Önceki tarif");
    await page.locator(".turnFront").waitFor({state:"detached"});
    assert.equal(await page.innerText(".bookText h3"), "Sebzeli ramen");
    await click("Kapat");
    assert.deepEqual(await page.evaluate(() => [
      displayCase("ton balığı (süzülmüş ve ufalanmış)"), displayCase("iç malzeme"),
      displayCase("ızgara"), displayCase("2 yumurta"), displayCase("USDA"),
      displayMeasure("yarım SU BARDAĞI"), displayMeasure("2 Yemek Kaşığı"),
      displayMeasure("çeyrek adet"), displayMeasure("üçte bir su bardağı"),
    ]), ["Ton balığı (süzülmüş ve ufalanmış)", "İç malzeme", "Izgara", "2 yumurta", "USDA",
      "Yarım su bardağı", "2 yemek kaşığı", "Çeyrek adet", "Üçte bir su bardağı"]);
    await page.evaluate(() => {
      const recipe = { id: -99, title: "ızgara balık", cat: "balık", fav: false, ing: [["ton balığı (süzülmüş ve ufalanmış)", "yarım", "su bardağı"]], steps: ["malzemeleri karıştır."], photo: "", authorSlug: "test", serv: "1" };
      recipeIndex.set(recipe.id, recipe);
      show(recipe.id);
    });
    assert.equal(await page.innerText("dialog h2"), "Izgara balık");
    assert.equal(await page.innerText(".prepItems span"), "Ton balığı (süzülmüş ve ufalanmış)");
    assert.equal(await page.innerText(".prepItems strong"), "Yarım su bardağı");
    assert.equal(await page.innerText(".directions li"), "Malzemeleri karıştır.");
    await click("Porsiyonu artır");
    assert.equal(await page.innerText(".prepItems strong"), "1 su bardağı");
    await click("Kapat");
    await page.evaluate(() => recipeIndex.delete(-99));
    const separated = await page.evaluate(() => {
      const ing = [["Lahana, havuç, mantar, taze soğan beyazı", "", ""]];
      const recipe = {id: -98, title: "Sebzeler", cat: "Salata", fav: false, ing, source: {id: 2704483403, rows: [3]}, steps: ["Karıştır."], photo: "", authorSlug: "test", serv: "1"};
      const profile = profileFor(recipe);
      recipeIndex.set(recipe.id, recipe);
      show(recipe.id);
      return [ingredientDisplayRows(recipe, profile).map(row => [row.name, row.index != null ? profile.items[row.index][1] : null]),
        separateIngredients("Ton balığı (süzülmüş ve ufalanmış)"), separateIngredients("Domates, doğranmış"),
        splitIngredientRow(["1,5 g tuz, 2 diş sarımsak", "", ""]), splitIngredientRow(["Tuz, karabiber", "1", "kaşık"]),
        parseIngredientList("1 su bardağı lahana, havuç"), parseIngredientList("1 yumurta, tuz")];
    });
    assert.deepEqual(separated, [[["Lahana",40],["havuç",40],["mantar",50],["taze soğan beyazı",null]],
      ["Ton balığı (süzülmüş ve ufalanmış)"], ["Domates, doğranmış"], [["tuz","1,5","g"],["sarımsak","2","diş"]], [["Tuz, karabiber","1","kaşık"]],
      [["lahana, havuç","1","su bardağı"]], [["yumurta","1",""],["tuz","",""]]]);
    assert.deepEqual(await page.locator(".prepItems span").allTextContents(), ["Lahana","Havuç","Mantar","Taze soğan beyazı"]);
    // Exercise the actual Turkish labels, including rounded and mixed fractions.
    assert.deepEqual(await page.evaluate(() => {
      const failures = [];
      for (const profile of Object.values(profiles)) {
        for (const count of new Set([1, 2, 4, profile.servings])) {
          const items = portionItems({profile, base: profile.servings, count, grams: new Map()});
          for (const [key, grams] of items) {
            const name = nutrientTable[key][0];
            const text = kitchenWeight(name, [grams], key);
            const parts = text?.match(/^(.+?) (su bardağı|yemek kaşığı|çay kaşığı|\S+)$/u);
            const back = parts && ingredientGrams(key, parts[1], parts[2]);
            if (!Number.isFinite(back) || Math.abs(back - grams) > grams * 0.15)
              failures.push({name, grams, text, back});
          }
        }
      }
      return failures;
    }), []);
    assert.equal(await page.locator(".prepItems input").count(), 4);
    assert.deepEqual(await page.locator(".prepItems strong").allTextContents(),
      ["1 avuç", "Yaklaşık üçte iki adet", "3 adet", "Miktar belirtilmemiş"]);
    assert.equal(await page.locator("#exactMeasures").isVisible(), false);
    assert.deepEqual(await page.locator("#exactMeasures li").allTextContents(), []);
    const summary = await page.innerText("#servingSummary");
    await click("Gramları göster");
    assert.deepEqual(await page.locator(".prepItems strong").allTextContents(),
      ["40 g", "40 g", "50 g", "Miktar belirtilmemiş"]);
    await click("Ev ölçülerini göster");
    await click("Adım adım izle");
    assert.equal(await page.innerText(".guide p"), "Karıştır.");
    await click("Tamamla ✓");
    assert.equal(await page.innerText(".guide p"), "Afiyet olsun!");
    await page.locator(".guide footer .primary").click();
    await page.locator(".guide").waitFor({state:"detached"});
    assert.equal(await page.innerText("#stepCount"), "1 / 1 adım");
    if (process.env.EDITION_SHOTS) {
      await page.setViewportSize({width:1440,height:1000});
      await page.evaluate(() => box.scrollTop=0);
      await page.screenshot({path:".local/edition-detail.jpg"});
      await page.setViewportSize({width:360,height:780});
    }
    await click("Kalorileri gör");
    assert(await page.locator("#nutrition").isVisible());
    await page.fill("#serves", "3");
    assert.equal(await page.inputValue("#people"), "3");
    assert.equal(await page.innerText("#servingSummary"), summary);
    await click("Tek kişiliğe dön");
    assert.equal(await page.inputValue("#serves"), "1");
    await click("Yapılışa dön");
    assert.equal(await page.locator(".directions button").getAttribute("aria-pressed"), "true");
    await page.locator(".prepItems input").first().check();
    assert.equal(await page.innerText("#prepCount"), "1 / 4 hazır");
    await click("Porsiyonu artır");
    assert.equal(await page.locator(".prepItems input:checked").count(), 1);
    assert.deepEqual(await page.locator("#exactMeasures li").allTextContents(), []);
    assert.equal(await page.locator(".prepItems strong").first().textContent(), "2 avuç");
    await click("Kapat");
    await page.evaluate(() => show(-98));
    assert.equal(await page.innerText("#stepCount"), "1 / 1 adım");
    await click("1. adımı tamamla");
    assert.equal(await page.innerText("#stepCount"), "0 / 1 adım");
    await click("Kapat");
    await page.evaluate(() => {recipeIndex.delete(-98); localStorage.removeItem("prep:" + viewer.id + ":-98");});
    assert.deepEqual(await page.evaluate(() => [
      recipeSteps("1. Suyu ekle 2. Karıştır 3. Pişir"),
      ingredientLine("200g un"), ingredientLine("1 paket vanilin"),
      scaledQuantity("2 adet", "", 0.5), scaledQuantity("1", "yemek kaşığı", 1/3),
      profileFor({ing:[["Yumurta","2","adet"],["Tuz","",""]]}).missing,
    ]), [["Suyu ekle", "Karıştır", "Pişir"], ["un","200","g"], ["vanilin","1","paket"], "1 adet","1 çay kaşığı", []]);
    assert.deepEqual(await page.evaluate(() => {
      const recipe = { ing: [["Sıvı yağ", "1", "kaşık"]], estimates: { 0: [15, 900, 0, 100, 0] } };
      const profile = profileFor(recipe);
      return [profile.estimated, calculateNutrition(profile.items).rows[0].name];
    }), [true, "Sıvı yağ"]);
    assert.deepEqual(await page.evaluate(() => [
      scaledQuantity("2⅔–3", "adet", 1, "Kuzu böbreği"),
      scaledQuantity("1/2", "", 1, "Limon"),
      scaledQuantity("8–9", "adet", 1/3, "Kuzu böbreği"),
      scaledQuantity("20", "g", 1, "Mısır"),
      scaledQuantity("3", "gram", 0.5, "Sarımsak"),
      scaledQuantity("50", "g", 1, "Yufka"),
      scaledQuantity("27,5", "g", 1, "Soğan"),
    ]), ["2 veya 3 adet", "yarım", "2 veya 3 adet", "2 yemek kaşığı", "yarım diş", "yarım adet", "çeyrek adet"]);
    assert.deepEqual(await page.evaluate(() => [
      scaledQuantity("0,38", "kaşık", 1, "Un"),
      scaledQuantity("0,38", "yemek kaşığı", 1, "Un"),
      scaledQuantity("0,03", "çay kaşığı", 1, "Tuz"),
      scaledQuantity("0,03", "çay kaşığı", 1, undefined, undefined, true),
      scaledQuantity("1,25", "adet", 1),
      scaledQuantity("0,38 kaşık", "", 1, "Un"),
      scaledQuantity("0,5", "su bardağı", 1),
      scaledQuantity("0,38", "kaşık", 2, "Un"),
    ]), ["yaklaşık üçte bir kaşık","yaklaşık 1 çay kaşığı",null,"0,03 çay kaşığı","1 tam çeyrek adet","yaklaşık üçte bir kaşık","yarım su bardağı","yaklaşık dörtte üç kaşık"]);
    await page.evaluate(() => {
      const recipe = {id:-97,title:"Ölçü denemesi",cat:"Test",fav:false,ing:[["Un","0,38","kaşık"],["Tuz","0,03","çay kaşığı"]],steps:["Karıştır."],photo:"",authorSlug:"test",serv:"1"};
      recipeIndex.set(recipe.id,recipe);
      show(recipe.id);
    });
    assert.deepEqual(await page.locator(".prepItems strong").allTextContents(), ["Yaklaşık üçte bir kaşık","Diğer ölçülere bak"]);
    assert.deepEqual(await page.locator("#exactMeasures li").allTextContents(), ["Tuz · 0,03 çay kaşığı"]);
    await click("Porsiyonu artır");
    assert.equal(await page.locator(".prepItems strong").first().textContent(), "Yaklaşık dörtte üç kaşık");
    await click("Kapat");
    await page.evaluate(() => recipeIndex.delete(-97));
    const portions = await page.evaluate(() => {
      const sample = { serv: "2", ing: [["Yumurta", "2", "adet"]] };
      const plan = portionPlan(sample);
      const first = portionItems(plan)[0][1];
      plan.count = 3;
      const triple = portionItems(plan)[0][1];
      plan.grams.set(0, 50);
      return [first, triple, portionItems(plan)[0][1], portionItems(portionPlan(sample))[0][1],
        scaledQuantity("Bir buçuk", "kaşık", 0.5), scaledQuantity("3–4", "diş", 0.5)];
    });
    assert.deepEqual(portions, [44, 132, 150, 44, "dörtte üç kaşık", "1 buçuk veya 2 diş"]);
    const grams = await page.evaluate(() => {
      const recipe = { ing: [["Nar ekşisi", "50", "g"]] };
      const profile = profileFor(recipe);
      return [calculateNutrition(profile.items).sums[0], profileFor({ ing: [["Nar ekşisi", "1", "kaşık"]] }).missing];
    });
    assert.deepEqual(grams, [154, [0]]);
    assert.deepEqual(await page.evaluate(() => {
      const ing = [["Somon", "3", "Dilim"], ["Sarımsak", "2", "Diş"],
        ["Limon suyu", "Yarım", ""], ["Zeytinyağı", "1", "Yemek Kaşığı"],
        ["Kekik", "1/2", "çay kaşığı"], ["Yumurta", "1,5", "adet"]];
      return [profileFor({ ing }).items.map(item => item[1]),
        profileFor({ ing: [...ing, ["Bilinmeyen", "1", "g"]] }).missing];
    }), [[255, 6, 24, 13.5, 0.5, 66], [6]]);
    await click("+ Tarif ekle");
    const fill = (name, value) => page.fill('[name="' + name + '"]', value);
    await fill("title", data.title);
    page.once("dialog", d => d.dismiss());
    await click("Kapat");
    assert.equal(await page.inputValue("[name=title]"), data.title);
    await fill("author", data.author);
    assert.equal(await page.locator("[name=desc]").count(), 0);
    page.once("dialog", d => d.accept());
    await click("Kapat");
    await click("+ Tarif ekle");
    await click("Metin taslağını aç");
    assert.equal(await page.inputValue("[name=title]"), data.title);
    await fill("cat", data.cat);
    await fill("steps", "1. Suyu ekle. 2. 10 dk. pişir. Servis et.");
    assert.deepEqual(await page.locator("#stepPreview li").allTextContents(),
      ["Suyu ekle.", "10 dk. pişir.", "Servis et."]);
    assert.equal(await page.locator("#autoSteps").count(), 0);
    await fill("steps", "Patatesleri yıka. İkiye böl. 20 dk. pişir.");
    assert.deepEqual(await page.locator("#stepPreview li").allTextContents(),
      ["Patatesleri yıka.", "İkiye böl.", "20 dk. pişir."]);
    await page.locator("summary").filter({hasText:"Toplu malzeme ekle"}).click();
    await page.fill("#ingredientText", "• 1,5 yemek kaşığı zeytinyağı\n2 diş sarımsak");
    await click("Listeye ekle");
    assert.deepEqual(await page.evaluate(() => rows()),
      [["zeytinyağı", "1,5", "yemek kaşığı"], ["sarımsak", "2", "diş"]]);
    await page.getByRole("button", { name: "Malzemeyi kaldır" }).last().click();
    assert.deepEqual(await page.evaluate(() => JSON.parse(sessionStorage.getItem(draftKey(0, viewer.id))).ing),
      [["zeytinyağı", "1,5", "yemek kaşığı"]]);
    await page.fill(".item input:nth-child(2)", "");
    await page.fill(".item input:nth-child(3)", "");
    await fill("steps", "Hazırla");
    await page.fill(".item input:first-child", "Su");
    await click("Gemini ile görsel üret");
    await page.waitForSelector("#preview img");
    const preview = await page.evaluate(() => photo);
    assert.ok(preview.startsWith("data:image/webp;") && preview.length <= 1333400);
    await click("Gemini ile görsel üret");
    await page.waitForSelector("#warning:not(:empty)");
    assert.equal(await page.evaluate(() => photo), preview);
    await click("Öneriyi geri al");
    assert.equal(await page.evaluate(() => photo), "");
    await click("Fotoğrafı kaldır");
    assert.equal(await page.locator("#preview img").count(), 0);
    assert(
      await page
        .locator("dialog")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
    await click("Kaydet");
    await click("Çorba");
    assert.equal(await page.innerText("article .byline strong"), data.author);
    await page.fill(".search", "corba tulu");
    assert.equal(await page.locator("article").count(), 1);
    await click("Rastgele tarif öner");
    assert.equal(await page.innerText("dialog h2"), data.title);
    await click("Kapat");
    await page.fill(".search", "zzzz");
    assert(await page.locator("#suggest").isDisabled());
    await click("Filtreleri temizle");
    assert.equal(await page.inputValue(".search"), "");
    await click("Çorba");
    await click("Deneme favorisi");
    await page.waitForSelector("article [aria-pressed=true]");
    assert.equal(await page.locator(".tags .active").innerText(), "Çorba");
    await click("Favoriler");
    await click("Tarifi gör →");

    await click("Porsiyonu artır");
    await click("Ölçülerimi kaydet");
    assert.deepEqual(await page.evaluate(() => {
      const account = viewer;
      const recipe = find(Number(box.querySelector("[id^=detail-]").id.slice(7)));
      try {
        const own = portionPlan(recipe).count;
        viewer = {id: -1};
        const other = portionPlan(recipe).count;
        viewer = null;
        const guest = portionPlan(recipe);
        return [own, other, guest.count, portionSettings(guest).includes("savePortions")];
      } finally {
        viewer = account;
      }
    }), [2, 1, 1, false]);
    await click("Kapat");
    await click("Tarifi gör →");
    assert.equal(await page.inputValue("#people"), "2");
    await click("Tek kişiliğe dön");
    assert.equal(await page.inputValue("#people"), "1");
    const ingredient = page.locator("dialog input[type=checkbox]").first();
    await ingredient.check();
    assert.equal(await page.innerText("#prepCount"), "Hepsi hazır");
    await click("Kapat");
    await click("Tarifi gör →");
    assert(await ingredient.isChecked());
    await click("Sıfırla");
    assert(!await ingredient.isChecked());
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
    assert.equal(queries.filter((q) => q.includes("ORDER BY k.id DESC")).length, 1);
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
    await page.evaluate(() => localStorage.clear());
    await click("Yönetici");
    await click("Çöp kutusu");
    await click("Geri yükle");
    await page.locator("article").waitFor();
    assert.equal(await page.locator("article h3").innerText(), "Yeni tarif");
    await click("Yönetici");
    await click("Çıkış yap");
    await click("Kayıt ol");
    const password = crypto.randomUUID();
    await fill("name", "Üye Deneme");
    await fill("username", "test_member");
    await fill("password", password);
    await page.locator("dialog form button.primary").click();
    await click("Hesabım");
    await click("Tariflerimi göster");
    assert.equal(await page.locator("article").count(), 0);
    await page.reload();
    await page.getByText("İlk tarifini ekle").waitFor();
    await click("Tüm Tarifler");
    assert.equal(await page.locator("article").count(), 1);
    await click("Hesabım");
    await click("Görünüm ayarları");
    await click("Adaçayı");
    await click("Koyu");
    await click("Tamam");
    await click("+ Tarif ekle");
    assert.equal(await page.inputValue("[name=author]"), "Üye Deneme");
    assert.equal(await page.locator("[name=author]").isEditable(), false);
    await click("Kapat");
    await click("Tarifi gör →");
    assert.equal(await page.getByRole("button", {name:"Sil", exact:true}).count(), 0);
    await click("Kapat");
    await click("Hesabım");
    await click("Çıkış yap");
    await click("Giriş yap");
    assert.equal(await page.locator("html").getAttribute("data-palette"), "wine");
    await fill("username", "test_member");
    await fill("password", password);
    await page.locator("dialog form button.primary").click();
    await page.getByRole("button", {name:"Hesabım"}).waitFor();
    assert.equal(await page.locator("html").getAttribute("data-palette"), "sage");
    assert.equal(await page.locator("html").getAttribute("data-mode"), "dark");
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "overflow " + width);
    }
    await page.setViewportSize({width: 360, height: 760});
    await click("Hesabım");
    await click("Şifre değiştir");
    const replacement = crypto.randomUUID();
    await fill("current", password);
    await fill("next", replacement);
    await fill("repeat", password);
    await click("Şifreyi değiştir");
    assert.match(await page.innerText("#warning"), /eşleşmiyor/);
    await fill("repeat", replacement);
    await click("Şifreyi değiştir");
    await page.getByText("Şifren değiştirildi.", {exact:false}).waitFor();
    await click("Çıkış yap");
    await click("Giriş yap");
    await fill("username", "test_member");
    await fill("password", replacement);
    await page.locator("dialog form button.primary").click();
    await page.getByRole("button", {name:"Hesabım"}).waitFor();
    assert.deepEqual(errors, []);
    console.log("UI PASS");
  } finally {
    await browser.close();
  }
}
db.close();
