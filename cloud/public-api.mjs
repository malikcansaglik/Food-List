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
const maxBytes = 1800000;
const encoder = new TextEncoder();
const text = (value) => typeof value === "string" && value.trim().length > 0;

function serializeRecipe(data) {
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
  return JSON.stringify({
    title: data.title.trim(),
    cat: data.cat.trim(),
    author: author.trim(),
    serv,
    photo,
    ing,
    steps,
  });
}

function recipeFromRow(row) {
  const { desc, ...recipe } = JSON.parse(row.data);
  return { ...recipe, id: row.id, fav: Boolean(row.fav) };
}

async function listRecipes(db) {
  const { results } = await db
    .prepare("SELECT id,data,fav FROM kitchen ORDER BY id DESC")
    .all();
  return json({ recipes: results.map(recipeFromRow), user: { id: 1 } });
}

async function handleRecipe(db, { a, id = 0, data, delta }) {
  if (a === "state") return listRecipes(db);
  if (!Number.isSafeInteger(id) || id < 0 || (!id && a !== "save"))
    return error("Geçersiz tarif numarası.", 400);
  let change;
  switch (a) {
    case "save": {
      const serialized = serializeRecipe(data);
      if (!serialized)
        return error(
          "Tarif adını, kategoriyi, malzemeleri, adımları ve fotoğrafı kontrol et.",
          400,
        );
      const row = await (
        id
          ? db
              .prepare("UPDATE kitchen SET data=? WHERE id=? RETURNING id,fav")
              .bind(serialized, id)
          : db
              .prepare("INSERT INTO kitchen(data) VALUES(?) RETURNING id,fav")
              .bind(serialized)
      ).first();
      if (row) change = { recipe: recipeFromRow({ ...row, data: serialized }) };
      break;
    }
    case "react": {
      const row = await db
        .prepare("UPDATE kitchen SET fav=1-fav WHERE id=? RETURNING fav")
        .bind(id)
        .first();
      if (row) change = { id, fav: Boolean(row.fav) };
      break;
    }
    case "delete": {
      const row = await db
        .prepare("DELETE FROM kitchen WHERE id=? RETURNING id")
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
    if (request.method === "GET" && Object.hasOwn(files, url.pathname)) {
      const [type, body, etag] = files[url.pathname];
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
      const body = await request.text();
      if (encoder.encode(body).length > maxBytes) return tooLarge();
      input = JSON.parse(body);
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
