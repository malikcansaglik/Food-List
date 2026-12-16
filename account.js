let viewer = null;

function accountDialog(mode = "login") {
  if (viewer) return profilePanel();
  const register = mode === "register";
  modal(`<h2>${register ? "Kayıt ol" : "Giriş yap"}</h2>
    <p class="muted">${register ? "Adın tariflerinde herkese görünür." : "Üye ve yönetici hesapları için giriş"}</p>
    ${form("submitAccount",
      `<input type="hidden" name="a" value="${mode}">` +
      (register ? field("name", "Ad soyad", "", "text", 'required maxlength="80" autocomplete="name"') : "") +
      field("username", "Kullanıcı adı", "", "text", 'required autocomplete="username" minlength="3" maxlength="32" autocapitalize="none" spellcheck="false" placeholder="Örn. ayse_34"') +
      (register ? '<small class="muted">3–32 karakter · İngilizce harf, rakam, nokta, alt çizgi veya kısa çizgi</small>' : "") +
      field("password", "Parola", "", "password", `required minlength="12" maxlength="128" placeholder="En az 12 karakter" autocomplete="${register ? "new" : "current"}-password"`) +
      btn("Parolayı göster", "togglePassword(this)", "plain") +
      (register && location.hash === "#admin-kurulum" ? field("setup", "Yönetici kurulum kodu", "", "password", "required") : ""),
      register ? "Kayıt ol" : "Giriş yap")}
    ${btn(register ? "Zaten üyeyim" : "Kayıt ol", register ? "accountDialog()" : "registerDialog()", "plain")}`);
}

function togglePassword(button) {
  const password = button.form.elements.password;
  password.type = password.type === "password" ? "text" : "password";
  button.textContent = password.type === "password" ? "Parolayı göster" : "Parolayı gizle";
}
function ownRecipes() { go("Tariflerim"); }
function registerDialog() { accountDialog("register"); }
function logout() { submitAccount({ a: "logout" }); }

async function submitAccount(input) {
  if (syncing) return;
  if (input.username && !/^[a-z0-9._-]{3,32}$/i.test(input.username.trim()))
    return note("Kullanıcı adında yalnızca İngilizce harf, rakam, nokta, alt çizgi ve kısa çizgi kullan.");
  syncing = true;
  const submit = box.querySelector("form button.primary");
  if (submit) submit.disabled = true;
  try {
    const { a, ...data } = input;
    await preferenceQueue;
    if (a === "register" || a === "login") {
      const salt = a === "register" ? crypto.randomUUID()
        : (await requestRecipes("loginSalt", { username: data.username })).salt;
      const encoder = new TextEncoder();
      const key = await crypto.subtle.importKey("raw", encoder.encode(data.password),
        "PBKDF2", false, ["deriveBits"]);
      const bytes = await crypto.subtle.deriveBits({
        name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations: 600000,
      }, key, 256);
      delete data.password;
      data.salt = salt;
      data.proof = Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, "0")).join("");
    }
    await requestRecipes(a, data);
    updates?.postMessage("account");
    if (location.hash === "#admin-kurulum") history.replaceState(null, "", "/");
    location.reload();
  } catch (error) {
    if (submit) submit.disabled = false;
    note(error instanceof TypeError ? "Bağlantını kontrol edip tekrar dene." : error.message);
    syncing = false;
  }
}

function menuRow(label, action, path) {
  return `<button class="menuRow" type="button" onclick="${action}">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>
    ${label}<span aria-hidden="true">›</span></button>`;
}

function profilePanel() {
  const initials = viewer.name.split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join("");
  const count = recipes.filter(recipe => recipe.authorSlug === viewer.slug).length;
  const stars = recipes.filter(recipe => recipe.fav).length;
  modal(`<section class="profilePanel">
    <h2>${viewer.admin ? "Yönetici hesabı" : "Hesabım"}</h2>
    <div class="identity"><b aria-hidden="true">${esc(initials.toLocaleUpperCase("tr-TR"))}</b>
      <div><strong>${esc(viewer.name)}</strong><div class="muted">@${esc(viewer.username)}</div></div>
    </div>
    <div class="profileStats">
      <button type="button" aria-label="Tariflerimi göster" onclick="ownRecipes()"><b>${count}</b>Tariflerim</button>
      <button type="button" aria-label="Favorilerimi göster" onclick="go('Favoriler')"><b>${stars}</b>Favorilerim</button>
    </div>
    <div class="profileMenu">
      ${menuRow("Görünüm ayarları", "appearance(true)", "M12 3a9 9 0 1 0 0 18c3 0 3-2 2-4s0-3 2-3h2c5 0 3-11-6-11ZM8 9h.1M12 7h.1M16 9h.1M7 13h.1")}
      ${menuRow("Çöp kutusu", "openTrash()", "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7")}
    </div>
    <button class="plain signOut" type="button" onclick="logout()">Çıkış yap</button>
  </section>`);
}

function accountBack() {
  return '<button type="button" class="plain accountBack" onclick="accountDialog()">‹ Hesabım</button>';
}
