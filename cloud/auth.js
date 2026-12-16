const encoder = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, "0")).join("");
const hash = async value => hex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));

async function derive(password, salt) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({
    name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations: 10000,
  }, key, 256));
}

function equalSecret(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const sessionName = request => new URL(request.url).protocol === "https:" ? "__Host-food" : "food-local";
async function sessionHash(request) {
  const prefix = sessionName(request) + "=";
  const cookie = (request.headers.get("Cookie") || "").split(/;\s*/).find(s => s.startsWith(prefix));
  return cookie ? hash(cookie.slice(prefix.length)) : null;
}

async function currentUser(request, db) {
  const key = await sessionHash(request);
  if (!key) return null;
  return db.prepare(`SELECT m.id,m.username,m.admin,m.palette,m.mode,a.name,a.slug
    FROM member_sessions s JOIN members m ON m.id=s.member_id
    JOIN authors a ON a.member_id=m.id WHERE s.hash=? AND s.expires>unixepoch()`).bind(key).first();
}

function sessionResponse(request, token) {
  const name = sessionName(request);
  const response = json({ ok: true });
  response.headers.set("Set-Cookie", name + "=" + token +
    "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" + (token ? 604800 : 0) +
    (name.startsWith("__Host-") ? "; Secure" : ""));
  return response;
}

async function countAttempts(db, bucket) {
  const limit = await db.prepare(`INSERT INTO auth_limits VALUES (?,1,unixepoch()+600)
    ON CONFLICT(bucket) DO UPDATE SET
    attempts=CASE WHEN expires<=unixepoch() THEN 1 ELSE attempts+1 END,
    expires=CASE WHEN expires<=unixepoch() THEN unixepoch()+600 ELSE expires END
    RETURNING attempts`).bind(bucket).first();
  return limit.attempts;
}

async function authenticate(request, env, input, user) {
  const db = env.DB;
  if (input.a === "logout") {
    const key = await sessionHash(request);
    if (key) await db.prepare("DELETE FROM member_sessions WHERE hash=?").bind(key).run();
    return sessionResponse(request, "");
  }
  const username = String(user?.username || input.username || "").trim();
  if (!/^[a-z0-9._-]{3,32}$/i.test(username)) return error("Kullanıcı adı geçersiz.", 400);
  const bucket = await hash((request.headers.get("CF-Connecting-IP") || "local") + ":" + input.a);
  if (await countAttempts(db, bucket) > 15) return error("Çok fazla deneme. 10 dakika sonra tekrar dene.", 429);
  if (input.a === "changePassword") return changePassword(request, db, user, input);
  if (input.a === "loginSalt") {
    const row = await db.prepare("SELECT salt FROM members WHERE username=?").bind(username).first();
    return json({ salt: row?.salt || crypto.randomUUID() });
  }
  if (typeof input.proof !== "string" || !/^[a-f0-9]{64}$/.test(input.proof) ||
      typeof input.salt !== "string" || !/^[a-f0-9-]{36}$/.test(input.salt))
    return error("Giriş ekranını yenileyip tekrar dene.", 400);
  let id, verifiedDigest;
  if (input.a === "register") {
    if (!text(input.name) || input.name.length > 80) return error("Adını ve soyadını kontrol et.", 400);
    const name = cleanName(input.name);
    const admin = Boolean(input.setup);
    if (admin && (!env.ADMIN_SETUP_CODE || env.ADMIN_SETUP_CODE.length < 32 ||
        typeof input.setup !== "string" || !equalSecret(input.setup, env.ADMIN_SETUP_CODE)))
      return error("Kurulum kodu geçersiz.", 403);
    const salt = input.salt;
    const digest = await derive(input.proof, "food-v2:" + salt);
    const base = slugFor(nameKey(name));
    const slug = base + "-" + crypto.randomUUID().slice(0, 12);
    try {
      const [created] = await db.batch([
        db.prepare("INSERT INTO members(username,salt,digest,admin) VALUES(?,?,?,?) RETURNING id")
          .bind(username, salt, digest, Number(admin)),
        db.prepare(`INSERT INTO authors(name,slug,member_id)
          SELECT ?, CASE WHEN EXISTS(SELECT 1 FROM authors WHERE slug=?) THEN ? ELSE ? END,id
          FROM members WHERE username=?`).bind(name, base, slug, base, username),
      ]);
      id = created.results[0].id;
    } catch (e) {
      if (!/unique constraint/i.test(String(e))) throw e;
      return error("Kullanıcı adı alınmış veya yönetici zaten oluşturulmuş.", 409);
    }
  } else {
    const account = await db.prepare("SELECT id,salt,digest FROM members WHERE username=?").bind(username).first();
    const digest = await derive(input.proof, "food-v2:" + (account?.salt || crypto.randomUUID()));
    if (!account || !equalSecret(digest, account.digest))
      return error("Kullanıcı adı veya parola hatalı.", 401);
    verifiedDigest = digest;
    id = account.id;
  }
  const previous = await sessionHash(request);
  if (previous) await db.prepare("DELETE FROM member_sessions WHERE hash=?").bind(previous).run();
  const token = crypto.randomUUID() + crypto.randomUUID();
  const issued = await db.prepare(`INSERT INTO member_sessions
    SELECT ?,id,unixepoch()+604800 FROM members WHERE id=? AND (? IS NULL OR digest=?)
    RETURNING member_id`).bind(await hash(token), id, verifiedDigest ?? null, verifiedDigest ?? null).first();
  if (!issued) return error("Şifre değişti. Tekrar giriş yap.", 401);
  return sessionResponse(request, token);
}

async function changePassword(request, db, user, input) {
  const { proof, newProof, newSalt } = input;
  if (![proof, newProof].every(p => typeof p === "string" && /^[a-f0-9]{64}$/.test(p)) ||
      typeof newSalt !== "string" || !/^[a-f0-9-]{36}$/.test(newSalt))
    return error("Şifre bilgilerini kontrol et.", 400);
  const member = await db.prepare("SELECT salt,digest FROM members WHERE id=?").bind(user.id).first();
  if (!member || !equalSecret(await derive(proof, "food-v2:" + member.salt), member.digest))
    return error("Mevcut şifre yanlış.", 403);
  if (newSalt === member.salt || newProof === proof) return error("Yeni bir şifre seç.", 400);

  const digest = await derive(newProof, "food-v2:" + newSalt);
  const token = crypto.randomUUID() + crypto.randomUUID();
  const next = await hash(token);
  const previous = await sessionHash(request);
  // A concurrent logout or password change must invalidate this request.
  const [issued] = await db.batch([
    db.prepare(`INSERT INTO member_sessions(hash,member_id,expires)
      SELECT ?,m.id,unixepoch()+604800 FROM members m JOIN member_sessions s ON s.member_id=m.id
      WHERE m.id=? AND m.digest=? AND s.hash=? AND s.expires>unixepoch() RETURNING member_id`)
      .bind(next, user.id, member.digest, previous),
    db.prepare(`UPDATE members SET salt=?,digest=? WHERE id=?
      AND EXISTS (SELECT 1 FROM member_sessions WHERE hash=? AND member_id=?)`)
      .bind(newSalt, digest, user.id, next, user.id),
    db.prepare(`DELETE FROM member_sessions WHERE member_id=? AND hash<>?
      AND EXISTS (SELECT 1 FROM member_sessions WHERE hash=? AND member_id=?)`)
      .bind(user.id, next, next, user.id),
  ]);
  if (!issued.results.length) return error("Oturum değişti. Tekrar giriş yap.", 401);
  return sessionResponse(request, token);
}
