import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

// Run the built Worker with an isolated, non-persistent D1 binding.
const runtime = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  scriptPath: "cloud/public-worker.mjs",
  compatibilityDate: "2025-12-01",
  d1Databases: ["DB"],
}));

async function post(payload, status = 200) {
  const response = await runtime.dispatchFetch("https://example.org/", {
    method: "POST",
    headers: { Origin: "https://example.org", "X-Listem": "1" },
    body: JSON.stringify({ ...payload, delta: true }),
  });
  const body = await response.json();
  assert.equal(response.status, status, JSON.stringify(body));
  return body;
}

try {
  const db = await runtime.getD1Database("DB");
  for (const name of ["public-schema", "001-authors", "002-author-cleanup", "003-recovery"]) {
    const sql = readFileSync("cloud/" + name + ".sql", "utf8").replace(/^--.*$/gm, "");
    // Trigger bodies contain their own semicolons.
    const separator = name === "002-author-cleanup" ? /(?<=END;)/ : /;/;
    for (const statement of sql.split(separator)) {
      if (statement.trim()) await db.prepare(statement).run();
    }
  }

  const data = {
    title: "Deneme", cat: "Tatlı", author: "Gizem Tülü",
    ing: [["Su", "", ""]], steps: ["Hazırla"],
  };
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
  assert.equal(await db.prepare("SELECT count(*) AS n FROM authors").first("n"), 0);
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
  console.log("D1 PASS");
} finally {
  await runtime.dispose();
}
