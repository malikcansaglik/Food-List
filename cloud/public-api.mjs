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

function categoryName(value) {
  return cleanName(value).toLocaleLowerCase("tr-TR")
    .replace(/(^| )\p{L}/gu, letter => letter.toLocaleUpperCase("tr-TR"));
}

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
  const directions = steps.flatMap(recipeSteps);
  if (!directions.length) return null;
  return {
    title: data.title.trim(),
    cat: categoryName(data.cat),
    author: author.trim(),
    serv,
    photo,
    ing: ing.map((row) => row.map((value) => value.trim())),
    steps: directions,
  };
}

const cleanName = (name) => name.normalize("NFC").trim().replace(/\s+/g, " ");
const nameKey = (name) => cleanName(name).toLocaleLowerCase("tr-TR");

function slugFor(key) {
  return key.normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ı", "i")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "kisi";
}

async function resolveLegacyAuthor(db, name) {
  const key = nameKey(name);

  const base = slugFor(key);
  const suffix = crypto.randomUUID().slice(0, 8);
  return db.prepare(`
    INSERT INTO authors(name, name_key, slug)
    VALUES (?, ?, CASE WHEN EXISTS(SELECT 1 FROM authors WHERE slug = ?)
      THEN ? ELSE ? END)
    ON CONFLICT(name_key) DO UPDATE SET name_key = excluded.name_key
    RETURNING id, name, slug
  `).bind(cleanName(name), key, base, base + "-" + suffix, base).first();
}

export async function backfillAuthors(db) {
  const { results } = await db.prepare(
    "SELECT id, json_extract(data, '$.author') AS name FROM kitchen WHERE author_id IS NULL ORDER BY id"
  ).all();
  const authorsByName = new Map();
  for (const row of results) {
    const name = text(row.name) ? row.name : "Malikcan Sağlık";
    const key = nameKey(name);
    let author = authorsByName.get(key);
    if (!author) {
      author = await resolveLegacyAuthor(db, name);
      authorsByName.set(key, author);
    }
    await db.prepare("UPDATE kitchen SET author_id = ? WHERE id = ? AND author_id IS NULL RETURNING id")
      .bind(author.id, row.id).first();
  }
}

export function pagePath(path) {
  return /^\/(?:favoriler|tariflerim|tarif-sahibi\/[^/]+)\/?$/.test(path) ? "/" : path;
}

async function recycle(db, id, revision) {
  const token = crypto.randomUUID();
  const [, removed] = await db.batch([
    db.prepare(`INSERT INTO recipe_trash
      SELECT ?, k.id, k.data, k.fav, k.revision, a.name, a.name_key, a.slug, unixepoch()+2592000, a.member_id
      FROM kitchen k JOIN authors a ON a.id=k.author_id
      WHERE k.id=? AND (? IS NULL OR k.revision=?)`).bind(token, id, revision, revision),
    db.prepare(`DELETE FROM kitchen WHERE id=? AND EXISTS
      (SELECT 1 FROM recipe_trash WHERE token=?) RETURNING id`).bind(id, token),
  ]);
  if (removed.results.length) return { deleted: id, token };
}

async function recover(db, id, token) {
  if (typeof token !== "string" || token.length !== 36) return false;
  const [, restored] = await db.batch([
    db.prepare(`INSERT OR IGNORE INTO authors(name,name_key,slug)
      SELECT t.name,t.name_key,
        CASE WHEN EXISTS(SELECT 1 FROM authors WHERE slug=t.slug)
          THEN t.slug || '-' || substr(t.token,1,12) ELSE t.slug END
      FROM recipe_trash t WHERE t.id=? AND t.token=? AND t.expires>unixepoch()
        AND t.member_id IS NULL AND NOT EXISTS (
          SELECT 1 FROM authors a WHERE a.slug=t.slug AND a.name=t.name AND a.member_id IS NULL
            AND a.name_key IS t.name_key)`).bind(id, token),
    db.prepare(`INSERT INTO kitchen(id,data,fav,author_id,revision)
      SELECT t.id,t.data,t.fav,a.id,t.revision+1 FROM recipe_trash t
      JOIN authors a ON a.member_id IS t.member_id AND (
        t.member_id IS NOT NULL OR a.name_key=t.name_key OR
        (t.name_key IS NULL AND a.name_key IS NULL AND a.name=t.name
          AND a.slug IN (t.slug,t.slug || '-' || substr(t.token,1,12))))
      WHERE t.id=? AND t.token=? AND t.expires>unixepoch() RETURNING id`).bind(id, token),
    db.prepare(`DELETE FROM recipe_trash WHERE token=? AND id=?
      AND EXISTS(SELECT 1 FROM kitchen WHERE id=?)`).bind(token, id, id),
  ]);
  return restored.results.length === 1;
}

async function servePhoto(db, id, revision) {
  const row = await db.prepare(`SELECT json_extract(data,'$.photo') AS photo
    FROM kitchen WHERE id=? AND revision=?`).bind(id, revision).first();
  const match = /^data:(image\/(?:jpeg|png|webp));base64,/.exec(row?.photo);
  if (!match) return error("Fotoğraf bulunamadı.", 404);
  let binary;
  try {
    binary = atob(row.photo.slice(match[0].length));
  } catch {
    return error("Fotoğraf okunamadı.", 422);
  }
  return new Response(Uint8Array.from(binary, c => c.charCodeAt(0)), {
    headers: { ...headers, "Content-Type": match[1], "Cache-Control": "private, max-age=300" },
  });
}

function recipeFromRow(row) {
  const { desc, directionsEdited, directionsAttempt, ...recipe } = JSON.parse(row.data);
  if (recipe.steps) recipe.steps = recipe.steps.flatMap(recipeSteps);
  return { ...recipe, cat: categoryName(recipe.cat), revision: row.revision, author: row.name, authorSlug: row.slug, id: row.id, fav: Boolean(row.fav) };
}

async function listRecipes(db, user, light = false, compact = false) {
  const data = light ? "json_remove(k.data, '$.photo')" : "k.data";
  const photo = light ? ", length(json_extract(k.data, '$.photo')) AS hasPhoto" : "";
  // Keep long instructions inside D1 until the detail view requests them.
  const fields = compact
    ? `CASE WHEN (SELECT sum(length(value)) FROM json_each(k.data, '$.steps')) > 1024
         THEN json_remove(k.data, '$.steps'${light ? ", '$.photo'" : ""})
         ELSE ${data} END AS data, json_array_length(k.data, '$.steps') AS stepCount`
    : `${data} AS data`;
  const { results } = await db
    .prepare(`SELECT k.id, ${fields}${photo}, k.revision, CASE WHEN ? THEN k.fav ELSE EXISTS(SELECT 1 FROM stars WHERE member_id=? AND recipe_id=k.id) END AS fav, a.name, a.slug, a.member_id
      FROM kitchen k JOIN authors a ON a.id = k.author_id ORDER BY k.id DESC`)
    .bind(user?.admin ?? 0, user?.id ?? null).all();
  const recipes = results.map(row => {
    const recipe = recipeFromRow(row);
    recipe.canEdit = Boolean(user && (user.admin || row.member_id === user.id));
    if (light) recipe.photo = row.hasPhoto ? `/photo/${row.id}/${row.revision}` : "";
    if (compact && !recipe.steps) recipe.stepCount = row.stepCount;
    return recipe;
  });
  return json({ recipes, user });
}

async function saveRecipe(db, id, recipe, choice, revision, keepPhoto, requestKey) {
  let name = cleanName(recipe.author);
  const key = nameKey(name);
  const separate = choice === "+";
  const selected = choice && !separate;
  const base = slugFor(key);
  const unique = base + "-" + crypto.randomUUID().slice(0, 12);
  let createAuthor;
  let lookup;
  let params;

  if (selected) {
    const author = await db.prepare("SELECT name FROM authors WHERE slug = ?")
      .bind(choice).first();
    if (!author || nameKey(author.name) !== key) return null;
    name = author.name;
    // Recheck both fields during the write in case another tab removed the author.
    lookup = "slug = ? AND name = ?";
    params = [choice, author.name];
  } else {
    // A stale edit must not create a person after the recipe was deleted.
    createAuthor = db.prepare(`
      INSERT INTO authors(name, name_key, slug)
      SELECT ?, ?, CASE WHEN ? OR EXISTS(SELECT 1 FROM authors WHERE slug = ?)
        THEN ? ELSE ? END
      WHERE ? = 0 OR EXISTS(SELECT 1 FROM kitchen WHERE id = ? AND (? IS NULL OR revision=?))
      ON CONFLICT(name_key) DO NOTHING
    `).bind(name, separate ? null : key, Number(separate), base, unique, base, id, id, revision, revision);
    lookup = separate ? "slug = ?" : "name_key = ?";
    params = [separate ? unique : key];
  }

  const data = JSON.stringify({ ...recipe, author: name });
  const returning = `RETURNING id, fav, revision,
    (SELECT name FROM authors WHERE id = kitchen.author_id) AS name,
    (SELECT slug FROM authors WHERE id = kitchen.author_id) AS slug`;
  const value = keepPhoto ? "json_set(?, '$.photo', COALESCE(json_extract(data, '$.photo'), ''))" : "?";
  const write = id
    ? db.prepare(`UPDATE kitchen SET revision=revision+1, data = ${value}, author_id = (SELECT id FROM authors WHERE ${lookup})
        WHERE id = ? AND (? IS NULL OR revision=?) AND EXISTS(SELECT 1 FROM authors WHERE ${lookup}) ${returning}`)
        .bind(data, ...params, id, revision, revision, ...params)
    : db.prepare(`INSERT INTO kitchen(data, author_id)
        SELECT ?, id FROM authors WHERE ${lookup} ${returning}`).bind(data, ...params);
  const statements = selected ? [write] : [createAuthor, write];
  if (requestKey) statements.push(db.prepare(`INSERT INTO recipe_requests
    SELECT ?, last_insert_rowid(), unixepoch()+86400 WHERE changes()=1`).bind(requestKey));
  const row = statements.length === 1 ? await write.first()
    : (await db.batch(statements))[selected ? 0 : 1].results[0];
  if (!row) return undefined;
  const { directionsEdited, ...visibleRecipe } = recipe;
  return { recipe: {
    ...visibleRecipe, revision: row.revision, author: row.name, authorSlug: row.slug, id: row.id, fav: Boolean(row.fav),
  } };
}

async function handleRecipe(db, user, apiKey, imageModel, { requestId, compact, a, id = 0, data, delta, favorite, revision = null, token, light }) {
  if (a === "state") return listRecipes(db, user, light === true, compact === true);
  if (a === "steps") {
    if (!Number.isSafeInteger(id) || !Number.isSafeInteger(revision)) return error("Geçersiz tarif.", 400);
    const row = await db.prepare("SELECT json_extract(data,'$.steps') steps FROM kitchen WHERE id=? AND revision=?")
      .bind(id,revision).first();
    return row ? json({steps:JSON.parse(row.steps).flatMap(recipeSteps)}) : error("Tarif değişti. Listeyi yenile.",409);
  }
  if (!user) return error("Bu işlem için giriş yap.", 401);
  if (a === "authors" && user.admin) {
    const { results } = await db.prepare("SELECT name,slug FROM authors WHERE member_id IS NOT NULL ORDER BY name").all();
    return json({ authors: results });
  }
  if (a === "trash") {
    const { results } = await db.prepare(`SELECT id, token, expires, name,
      json_extract(data,'$.title') AS title FROM recipe_trash
      WHERE expires>unixepoch() AND (?=1 OR member_id=?)
      ORDER BY expires DESC, id DESC`).bind(user.admin, user.id).all();
    return json({ items: results });
  }
  if (revision !== null && (!Number.isSafeInteger(revision) || revision < 1))
    return error("Geçersiz tarif sürümü.", 400);
  if (!Number.isSafeInteger(id) || id < 0 || (!id && a !== "save" && a !== "generatePhoto"))
    return error("Geçersiz tarif numarası.", 400);
  let previous;
  if (id && (a === "save" || a === "generatePhoto")) {
    if (!user.admin && !revision) return error("Sayfayı yenile.", 409);
    const current = await db.prepare(
      "SELECT a.member_id, json_remove(k.data,'$.photo') AS recipe FROM kitchen k " +
      "JOIN authors a ON a.id=k.author_id WHERE k.id=? AND (? IS NULL OR k.revision=?)"
    ).bind(id, revision, revision).first();
    if (!current) return revision === null ? error("Tarif bulunamadı.", 404) : error("Kayıt değişti veya bulunamadı.", 409);
    if (!user.admin && current.member_id !== user.id)
      return error("Yalnızca kendi tarifini değiştirebilirsin.", 403);
    previous = JSON.parse(current.recipe);
  }
  if (!user.admin && id && ["delete", "restore"].includes(a)) {
    if (a !== "restore" && !revision) return error("Sayfayı yenile.", 409);
    const owner = a === "restore"
      ? await db.prepare("SELECT member_id FROM recipe_trash WHERE id=? AND token=?").bind(id, typeof token === "string" ? token : "").first()
      : await db.prepare("SELECT a.member_id FROM kitchen k JOIN authors a ON a.id=k.author_id WHERE k.id=? AND k.revision=?").bind(id, revision).first();
    if (!owner) return error("Kayıt değişti veya bulunamadı.", 409);
    if (owner.member_id !== user.id) return error("Yalnızca kendi tarifini değiştirebilirsin.", 403);
  }
  if (a === "generatePhoto")
    return generateDishPhoto(db, user, apiKey, imageModel, data);
  let change;
  switch (a) {
    case "save": {
      if (!user.admin || (!id && !data?.author))
        data = { ...data, author: user.name, authorChoice: user.slug };
      const recipe = normalizeRecipe(data);
      if (!recipe)
        return error(
          "Tarif adını, kategoriyi, malzemeleri, adımları ve fotoğrafı kontrol et.",
          400,
        );
      if (data.authorChoice != null && typeof data.authorChoice !== "string")
        return error("Tarif sahibi seçimi geçersiz.", 400);
      let requestKey;
      if (!id && requestId !== undefined) {
        if (typeof requestId !== "string" || !/^[a-f0-9-]{36}$/i.test(requestId))
          return error("Geçersiz işlem kimliği.", 400);
        requestKey = user.id + ":" + requestId;
        if (await db.prepare("SELECT 1 FROM recipe_requests WHERE request_key=?").bind(requestKey).first())
          return error("Bu tarif kaydedildi. Listeyi yenile.", 409);
      }
      const keepPhoto = Boolean(id && data.keepPhoto === true);
      const oldRows = new Set((previous?.ing || []).map(ingredientIdentity));
      if (!curatedSource(recipe)) recipe.ing = recipe.ing.flatMap(row =>
        oldRows.has(ingredientIdentity(row)) ? [row] : splitIngredientRow(row));
      carryIngredients(recipe, previous);
      const warning = await enrichRecipe(db, user, apiKey, recipe, previous, data.retry === true);
      try {
        change = await saveRecipe(db, id, recipe, data.authorChoice, revision, keepPhoto, requestKey);
      } catch (e) {
        if (requestKey && /unique constraint.*recipe_requests/i.test(String(e)))
          return error("Bu tarif kaydedildi. Listeyi yenile.", 409);
        throw e;
      }
      if (change && warning) change.warning = warning;
      if (change && (keepPhoto || (light && recipe.photo))) {
        change.recipe.photo = "/photo/" + change.recipe.id + "/" + change.recipe.revision;
      }
      if (change === null) return error("Tarif sahibini tekrar seç.", 400);
      break;
    }
    case "react": {
      if (favorite !== undefined && typeof favorite !== "boolean")
        return error("Favori seçimi geçersiz.", 400);
      if (!user.admin) {
        if (typeof favorite !== "boolean") return error("Favori seçimi gerekli.", 400);
        const write = favorite
          ? db.prepare("INSERT OR IGNORE INTO stars SELECT ?,id FROM kitchen WHERE id=?")
          : db.prepare("DELETE FROM stars WHERE member_id=? AND recipe_id=?");
        const [, check] = await db.batch([
          write.bind(user.id, id),
          db.prepare("SELECT id FROM kitchen WHERE id=?").bind(id),
        ]);
        if (check.results.length) change = { id, fav: favorite };
        break;
      }
      // Older clients only send an id and expect a toggle.
      const row = await db.prepare(
        "UPDATE kitchen SET fav = COALESCE(?, 1 - fav) WHERE id = ? RETURNING fav"
      ).bind(favorite === undefined ? null : Number(favorite), id).first();
      if (row) change = { id, fav: Boolean(row.fav) };
      break;
    }
    case "delete":
      change = await recycle(db, id, revision);
      break;
    case "restore":
      if (!await recover(db, id, token))
        return error("Tarif geri alınamadı. Süre dolmuş veya kayıt değişmiş olabilir.", 409);
      return listRecipes(db, user, light === true);
    default:
      return error("Bilinmeyen işlem.", 400);
  }
  if (!change && revision !== null) return error("Tarif değişmiş veya silinmiş. Sayfayı yenile.", 409);
  if (!change) return error("Tarif bulunamadı. Sayfayı yenile.", 404);
  if (change.recipe) {
    change.recipe.canEdit = true;
    if (!user.admin) change.recipe.fav = id !== 0 && Boolean(await db.prepare(
      "SELECT 1 FROM stars WHERE member_id=? AND recipe_id=?"
    ).bind(user.id, change.recipe.id).first());
  }
  // Older tabs still expect a full snapshot after a write.
  return delta === true ? json(change) : listRecipes(db, user);
}

export default {
  async scheduled(event, env) {
    await env.DB.batch(["member_sessions", "auth_limits", "recipe_trash", "recipe_requests", "food_cache"]
      .map(table => env.DB.prepare("DELETE FROM " + table + " WHERE expires <= unixepoch()")));
    await polishPendingDirections(env.DB, env.GEMINI_API_KEY);
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "HEAD") {
      const response = await this.fetch(new Request(request.url, {headers: request.headers}), env);
      return new Response(null, { status: response.status, headers: response.headers });
    }
    if (request.method === "GET" && (url.pathname.startsWith("/tarif/") ||
        ["/robots.txt","/sitemap.xml"].includes(url.pathname)))
      return publicRoute(url.pathname, env.DB);
    const path = pagePath(url.pathname);
    const photo = /^\/photo\/(\d+)\/(\d+)$/.exec(path);
    if (request.method === "GET" && photo) {
      if (!env.DB) return error("Veritabanı bağlantısı eksik.", 503);
      if (!photo.slice(1).every(n => Number.isSafeInteger(Number(n)))) return error("Geçersiz fotoğraf.", 400);
      return servePhoto(env.DB, Number(photo[1]), Number(photo[2]));
    }
    if (request.method === "GET" && Object.hasOwn(files, path)) {
      const [type, body, etag] = files[path];
      const assetHeaders = {
        ...headers,
        "Content-Type": type + "; charset=utf-8",
        "Cache-Control": "private, no-cache",
        ETag: etag,
        ...(url.pathname === "/" && { "X-Robots-Tag": "index, follow" }),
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
      if (["login", "register", "loginSalt"].includes(input.a))
        return await authenticate(request, env, input);
      const user = await currentUser(request, env.DB);
      if (input.a !== "state" && Object.hasOwn(input, "account") &&
          input.account !== (user?.id ?? null))
        return error("Oturum değişti. Sayfayı yenileyip hesabını kontrol et.", 401);
      if (input.a === "generatePhoto" && (!user || user.id !== input.account))
        return error("Görsel üretmek için giriş yap.", 401);
      if (input.a === "changePassword") {
        if (!user || user.id !== input.account) return error("Tekrar giriş yap.", 401);
        return await authenticate(request, env, input, user);
      }
      if (input.a === "logout") return await authenticate(request, env, input);
      if (input.a === "preference") {
        if (!user || user.id !== input.account) return error("Oturum değişti. Sayfayı yenile.", 401);
        const { setting, value } = input;
        const allowed = setting === "palette" ? ["wine", "sage", "plum"]
          : setting === "mode" ? ["auto", "light", "dark"] : [];
        if (!allowed.includes(value)) return error("Geçersiz görünüm seçimi.", 400);
        const sql = setting === "palette"
          ? "UPDATE members SET palette=? WHERE id=?"
          : "UPDATE members SET mode=? WHERE id=?";
        await env.DB.prepare(sql).bind(value, user.id).run();
        return json({ ok: true });
      }
      return await handleRecipe(env.DB, user, env.GEMINI_API_KEY, env.GEMINI_IMAGE_MODEL, input);
    } catch {
      return error("İşlem tamamlanamadı. Lütfen tekrar dene.", 500);
    }
  },
};
