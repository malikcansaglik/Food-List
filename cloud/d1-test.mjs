import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

// Run the built Worker with an isolated, non-persistent D1 binding.
const runtime = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  scriptPath: "cloud/public-worker.mjs",
  compatibilityDate: "2025-12-01",
  bindings: { ADMIN_SETUP_CODE: "test-only-setup-key-not-for-production" },
  d1Databases: ["DB"],
}));

let cookie = "";
async function post(payload, status = 200) {
  if (payload.password) {
    const salt = payload.a === "register" ? crypto.randomUUID()
      : (await post({ a: "loginSalt", username: payload.username })).salt;
    const { pbkdf2Sync } = await import("node:crypto");
    payload = { ...payload, salt, proof: pbkdf2Sync(payload.password, salt, 600000, 32, "sha256").toString("hex") };
    delete payload.password;
  }
  const response = await runtime.dispatchFetch("https://example.org/", {
    method: "POST",
    headers: { Cookie: cookie, Origin: "https://example.org", "X-Listem": "1" },
    body: JSON.stringify({ ...payload, delta: true }),
  });
  if (response.headers.has("Set-Cookie")) cookie = response.headers.get("Set-Cookie").split(";")[0];
  const body = await response.json();
  assert.equal(response.status, status, JSON.stringify(body));
  return body;
}

try {
  const db = await runtime.getD1Database("DB");
  for (const name of ["public-schema", "001-authors", "002-author-cleanup", "003-recovery", "004-members", "005-recipes"]) {
    const sql = readFileSync("cloud/" + name + ".sql", "utf8").replace(/^--.*$/gm, "");
    // Trigger bodies contain their own semicolons.
    const separator = /;(?=\s*(?:CREATE|ALTER|DROP|$))/;
    for (const statement of sql.split(separator)) {
      if (statement.trim()) await db.prepare(statement).run();
    }
  }

  const data = {
    title: "Deneme", cat: "Tatlı", author: "Gizem Tülü",
    ing: [["Su", "", ""]], steps: ["Hazırla"],
  };
  await post({a:"save", data}, 401);
  const credentials = { name:"Test", username:"admin-test", password:crypto.randomUUID() };
  await post({a:"register", ...credentials, setup:"test-only-setup-key-not-for-production"});
  const create = () => post({ a: "save", data });
  const pair = await Promise.all([create(), create()]);
  for (const { recipe } of pair) assert.equal(recipe.authorSlug, "gizem-tulu");
  const id = pair[0].recipe.id;
  const edit = await post({ a: "save", id, data: { ...data, author: "Yeni kişi" } });
  assert.equal(edit.recipe.authorSlug, "yeni-kisi");
  for (const { recipe } of pair) {
    const result = await post({ a: "delete", id: recipe.id });
    assert.equal(result.deleted, recipe.id);
  }
  await post({ a: "save", id, data }, 404);
  assert.equal(await db.prepare("SELECT count(*) AS n FROM authors WHERE member_id IS NULL").first("n"), 0);
  const upload = await post({ a: "save", light: true,
    data: { ...data, photo: "data:image/png;base64,AQID" } });
  const photoId = upload.recipe.id;
  const image = await runtime.dispatchFetch("https://example.org" + upload.recipe.photo);
  assert.deepEqual([...new Uint8Array(await image.arrayBuffer())], [1, 2, 3]);
  await post({ a: "react", id: photoId, favorite: true });
  const deleted = await post({ a: "delete", id: photoId, revision: 1 });
  const restored = await post({ a: "restore", token: deleted.token, id: photoId, light: true });
  assert.equal(restored.recipes[0].fav, true);
  assert.equal(restored.recipes[0].revision, 2);
  assert.equal(restored.recipes[0].photo, "/photo/" + photoId + "/2");
  await post({ a: "save", id: photoId, revision: 1, data }, 409);
  await post({ a: "logout" });
  await post({ a: "register", name: data.author, username: "member1", password: credentials.password, admin: true });
  const member = await post({a:"state"});
  assert.equal(member.user.admin, 0);
  assert.equal((await post({ a: "trash" })).items.length, 0);
  await post({ a: "save", account: member.user.id + 1, data }, 401);
  await post({ a: "react", id: 999999, favorite: true }, 404);
  assert.equal(member.recipes[0].canEdit, false);
  assert.equal(member.recipes[0].fav, false);
  await post({a:"delete",id:photoId,revision:2},403);
  await post({a:"save",id:photoId,revision:2,data},403);
  const generate = {a:"generatePhoto",account:member.user.id, data:{title:"Çorba", ingredients:["Su"]}};
  await post({...generate, id:photoId, revision:2},403);
  await post({...generate, account:null},401);
  await post(generate,503);
  const requestId = crypto.randomUUID();
  const mine = await post({a:"save",requestId,data:{...data,author:"Someone else",authorChoice:"+"}});
  assert.equal(mine.recipe.authorSlug,member.user.slug);
  assert.equal(mine.recipe.author,member.user.name);
  await post({a:"save",requestId,data},409);
  await post({a:"react",id:mine.recipe.id,favorite:true});
  const own = {id:mine.recipe.id, revision:1};
  await post({a:"save",...own,data});
  const removed = await post({a:"delete",id:own.id,revision:2});
  await post({a:"logout"});
  await post({a:"login",username:"member1",password:credentials.password});
  const trash = (await post({a:"trash"})).items;
  assert.equal(trash.length, 1);
  assert.equal(trash[0].token, removed.token);
  const memberState = await post({a:"restore",id:own.id,token:trash[0].token});
  const restoredMine = memberState.recipes.find(r=>r.id===own.id);
  assert.equal(restoredMine.fav,true);
  assert.equal(restoredMine.authorSlug,member.user.slug);
  assert.equal(restoredMine.canEdit,true);
  assert.equal((await post({a:"trash"})).items.length, 0);
  const pref = { a: "preference", account: member.user.id, setting: "palette", value: "sage" };
  await post(pref);
  await post({ ...pref, setting: "mode", value: "dark" });
  await post({ ...pref, setting: "admin", value: "1" }, 400);
  const stale = cookie;
  await post({a:"logout"});
  cookie = stale;
  await post({a:"save",data},401);
  await post({a:"login",username:"member1",password:credentials.password});
  const again = (await post({a:"state"})).user;
  assert.equal(again.palette, "sage");
  assert.equal(again.mode, "dark");
  await post({a:"logout"});
  await post({a:"login",...credentials});
  await post(pref, 401);
  assert.equal((await post({a:"state"})).user.palette, "wine");
  assert.equal((await post({a:"state"})).user.admin,1);
  await post({a:"delete",id:own.id,revision:3});
  const { pbkdf2Sync } = await import("node:crypto");
  const proof = (password, salt) => pbkdf2Sync(password, salt, 600000, 32, "sha256").toString("hex");
  for (const username of [credentials.username, "member1"]) {
    cookie = "";
    const login = { a: "login", username, password: credentials.password };
    await post(login);
    const otherSession = cookie;
    cookie = "";
    await post(login);
    const before = (await post({a:"state"})).user;
    const salt = (await post({a:"loginSalt", username})).salt;
    const password = crypto.randomUUID();
    const newSalt = crypto.randomUUID();
    const update = { a: "changePassword", account: before.id, newSalt,
      proof: proof(login.password, salt), newProof: proof(password, newSalt) };
    await post({...update, account: before.id+1}, 401);
    await post({...update, proof: "0".repeat(64)}, 403);
    const previous = cookie;
    await post(update);
    assert.notEqual(cookie, previous);
    assert.deepEqual((await post({a:"state"})).user, before);
    for (const expired of [previous, otherSession]) {
      cookie = expired;
      assert.equal((await post({a:"state"})).user, null);
    }
    await post(update, 401);
    await post(login, 401);
    await post({ ...login, password });
    assert.deepEqual((await post({a:"state"})).user, before);
  }
  console.log("D1 PASS");
} finally {
  await runtime.dispose();
}
