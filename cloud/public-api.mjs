const headers = {
  "X-Robots-Tag": "noindex, nofollow",
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy":
    "default-src 'self'; img-src 'self' data:; media-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};
const json = (value, status = 200) => Response.json(value, { headers, status });
const error = (message, status) => json({ error: message }, status);
export const maxBytes = 1_800_000;
const text = (value) => typeof value === "string" && value.trim().length > 0;

function normalizeRecipe(data) {
  if (!text(data?.author) || data.author.trim().length > 80) return null;
  if (!text(data?.title) || !text(data.cat)) return null;
  const { ing, steps, photo = "", author, serv = "" } = data;
  if (![photo, serv].every((v) => typeof v === "string")) return null;
  if (
    photo &&
    (photo.length > 1333400 ||
      !/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/]+={0,2}$/.test(photo))
  )
    return null;
  if (serv && (!Number.isSafeInteger(Number(serv)) || Number(serv) < 1))
    return null;
  if (
    !Array.isArray(ing) ||
    !ing.length ||
    !ing.every(
      (row) =>
        Array.isArray(row) &&
        row.length === 3 &&
        text(row[0]) &&
        row.every((v) => typeof v === "string"),
    )
  )
    return null;
  if (!Array.isArray(steps) || !steps.length || !steps.every(text)) return null;
  return {
    title: data.title.trim(),
    cat: data.cat.trim(),
    author: author.trim(),
    serv,
    photo,
    ing,
    steps,
  };
}

const cleanName = (name) => name.normalize("NFC").trim().replace(/\s+/g, " ");
const nameKey = (name) => cleanName(name).toLocaleLowerCase("tr-TR");

function slugFor(key) {
  return key.normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ı", "i")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "kisi";
}

async function resolveAuthor(db, name, choice) {
  const key = nameKey(name);
  if (choice && choice !== "+") {
    const existing = await db.prepare("SELECT * FROM authors WHERE slug = ?")
      .bind(choice).first();
    return existing && nameKey(existing.name) === key ? existing : null;
  }
  const base = slugFor(key);
  const suffix = crypto.randomUUID().slice(0, 8);
  // A null key keeps explicitly separate people with the same name distinct.
  return db.prepare(`
    INSERT INTO authors(name, name_key, slug)
    VALUES (?, ?, CASE WHEN EXISTS(SELECT 1 FROM authors WHERE slug = ?)
      THEN ? ELSE ? END)
    ON CONFLICT(name_key) DO UPDATE SET name_key = excluded.name_key
    RETURNING id, name, slug
  `).bind(cleanName(name), choice === "+" ? null : key, base, base + "-" + suffix, base).first();
}

export async function backfillAuthors(db) {
  const { results } = await db.prepare(
    "SELECT id, json_extract(data, '$.author') AS name FROM kitchen WHERE author_id IS NULL ORDER BY id"
  ).all();
  for (const row of results) {
    const name = text(row.name) ? row.name : "Malikcan Sağlık";
    const author = await resolveAuthor(db, name);
    await db.prepare("UPDATE kitchen SET author_id = ? WHERE id = ? AND author_id IS NULL RETURNING id")
      .bind(author.id, row.id).first();
  }
}

export function pagePath(path) {
  return /^\/(?:favoriler|tarif-sahibi\/[^/]+)\/?$/.test(path) ? "/" : path;
}

function recipeFromRow(row) {
  const { desc, ...recipe } = JSON.parse(row.data);
  return { ...recipe, author: row.name, authorSlug: row.slug, id: row.id, fav: Boolean(row.fav) };
}

async function listRecipes(db) {
  const { results } = await db
    .prepare(`SELECT k.id, k.data, k.fav, a.name, a.slug
      FROM kitchen k JOIN authors a ON a.id = k.author_id ORDER BY k.id DESC`)
    .all();
  return json({ recipes: results.map(recipeFromRow), user: { id: 1 } });
}

async function saveRecipe(db, id, recipe, author) {
  recipe.author = author.name;
  const data = JSON.stringify(recipe);
  const statement = id
    ? db.prepare("UPDATE kitchen SET data = ?, author_id = ? WHERE id = ? RETURNING id, fav")
        .bind(data, author.id, id)
    : db.prepare("INSERT INTO kitchen (data, author_id) VALUES (?, ?) RETURNING id, fav")
        .bind(data, author.id);
  const row = await statement.first();
  if (row) return { recipe: { ...recipe, authorSlug: author.slug, id: row.id, fav: Boolean(row.fav) } };
}

async function handleRecipe(db, { a, id = 0, data, delta }) {
  if (a === "state") return listRecipes(db);
  if (!Number.isSafeInteger(id) || id < 0 || (!id && a !== "save"))
    return error("Geçersiz tarif numarası.", 400);
  let change;
  switch (a) {
    case "save": {
      const recipe = normalizeRecipe(data);
      if (!recipe)
        return error(
          "Tarif adını, kategoriyi, malzemeleri, adımları ve fotoğrafı kontrol et.",
          400,
        );
      if (data.authorChoice != null && typeof data.authorChoice !== "string")
        return error("Tarif sahibi seçimi geçersiz.", 400);
      const author = await resolveAuthor(db, recipe.author, data.authorChoice);
      if (!author) return error("Tarif sahibini tekrar seç.", 400);
      change = await saveRecipe(db, id, recipe, author);
      break;
    }
    case "react": {
      const row = await db
        .prepare("UPDATE kitchen SET fav = 1 - fav WHERE id = ? RETURNING fav")
        .bind(id)
        .first();
      if (row) change = { id, fav: Boolean(row.fav) };
      break;
    }
    case "delete": {
      const row = await db
        .prepare("DELETE FROM kitchen WHERE id = ? RETURNING id")
        .bind(id)
        .first();
      if (row) change = { deleted: id };
      break;
    }
    default:
      return error("Bilinmeyen işlem.", 400);
  }
  if (!change) return error("Tarif bulunamadı. Sayfayı yenile.", 404);
  // Older tabs still expect a full snapshot after a write.
  return delta === true ? json(change) : listRecipes(db);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = pagePath(url.pathname);
    if (request.method === "GET" && Object.hasOwn(files, path)) {
      const [type, body, etag] = files[path];
      const assetHeaders = {
        ...headers,
        "Content-Type": type + "; charset=utf-8",
        "Cache-Control": "private, no-cache",
        ETag: etag,
      };
      if (request.headers.get("If-None-Match") === etag)
        return new Response(null, { status: 304, headers: assetHeaders });
      return new Response(body, { headers: assetHeaders });
    }
    if (
      request.method !== "POST" ||
      url.pathname !== "/" ||
      request.headers.get("Origin") !== url.origin ||
      request.headers.get("X-Listem") !== "1"
    )
      return error("Geçersiz istek.", 403);
    if (!env.DB) return error("Veritabanı bağlantısı eksik.", 503);
    const tooLarge = () =>
      error("Dosya çok büyük. Daha küçük bir fotoğraf seç.", 413);
    if (Number(request.headers.get("Content-Length")) > maxBytes)
      return tooLarge();
    let input;
    try {
      const bytes = await request.arrayBuffer();
      if (bytes.byteLength > maxBytes) return tooLarge();
      input = JSON.parse(new TextDecoder().decode(bytes));
      if (!input || typeof input.a !== "string") throw Error();
    } catch {
      return error("İstek okunamadı.", 400);
    }
    try {
      return await handleRecipe(env.DB, input);
    } catch {
      return error("İşlem tamamlanamadı. Lütfen tekrar dene.", 500);
    }
  },
};
