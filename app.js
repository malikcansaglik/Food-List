const $ = (id) => document.getElementById(id),
  root = $("root"),
  box = $("dialog"),
  esc = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
let recipes = [];
let page = "Tüm Tarifler",
  cat = "",
  query = "",
  timer;
let syncing = false;
const updates = typeof BroadcastChannel === "function" ? new BroadcastChannel("food-list") : null;
if (updates) updates.onmessage = ({ data }) => {
  if (data !== "account" && data !== "recipes") return;
  const editingForm = box.open && box.querySelector("form");
  if (data === "account" && !editingForm && !syncing) return location.reload();
  if (editingForm) {
    note(data === "account" ? "Hesap değişti. Kaydetmeden önce hesabını kontrol et." :
      "Başka bir sekmede tarifler değişti. Açık formun korunuyor.");
  }
  const prompt = $("refreshList");
  if (prompt) prompt.hidden = false;
};
const recipeIndex = new Map();
const searchIndex = new WeakMap();
const find = (id) => recipeIndex.get(id);
const lower = (value) => String(value).toLocaleLowerCase("tr-TR");
const searchKey = foodKey;

function searchable(recipe) {
  if (!searchIndex.has(recipe)) {
    searchIndex.set(
      recipe,
      searchKey(
        [
          recipe.title,
          ownerName(recipe),
          recipe.cat,
          ...recipe.ing.flat(),
        ].join(" "),
      ),
    );
  }
  return searchIndex.get(recipe);
}

function applyResponse(result) {
  if (Array.isArray(result.recipes)) {
    viewer = result.user;
    if (viewer) {
      html.dataset.mode = viewer.mode;
      html.dataset.palette = viewer.palette;
      paint();
    }
    recipes = result.recipes;
    recipeIndex.clear();
    for (const recipe of recipes) recipeIndex.set(recipe.id, recipe);
  } else if (result.recipe) {
    const recipe = result.recipe;
    const index = recipes.indexOf(find(recipe.id));
    if (index < 0) recipes.unshift(recipe);
    else recipes[index] = recipe;
    recipeIndex.set(recipe.id, recipe);
  } else if (result.deleted) {
    recipeIndex.delete(result.deleted);
    recipes = recipes.filter((recipe) => recipe.id !== result.deleted);
  } else if (typeof result.fav === "boolean" && find(result.id)) {
    find(result.id).fav = result.fav;
  } else throw Error("Beklenmeyen yanıt. Sayfayı yenile.");
}

async function requestRecipes(action, payload) {
  const response = await fetch("/", {
    signal: AbortSignal.timeout(action === "generatePhoto" ? 70000 : 25000),
    method: "POST",
    headers: { "X-Listem": "1", "Content-Type": "application/json" },
    body: JSON.stringify({ a: action, delta: true, light: true, compact: action === "state", account: viewer?.id ?? null, ...payload }),
  });
  if (response.status === 413) throw Error("Tarif çok büyük. Daha küçük bir fotoğraf seç.");
  const result = await response.json();
  if (!response.ok || result.error) {
    const failure = Error(result.error || "İşlem tamamlanamadı.");
    failure.status = response.status;
    throw failure;
  }
  return result;
}

function refreshFavorite(id, detail) {
  const recipe = find(id);
  const favorite = recipe.fav;
  const star = cardCache.get(recipe)?.querySelector("#star-" + id);
  if (page === "Favoriler") cards();
  if (star) {
    star.setAttribute("aria-pressed", String(favorite));
  }
  if (detail && box.open && $("detail-" + detail)) {
    const toggle = $("detailFavorite");
    toggle.textContent = favorite ? "★ Favoride" : "☆ Favori";
    toggle.setAttribute("aria-pressed", String(favorite));
  }
}

async function sync(action = "state", payload = {}, next = page, detail = 0) {
  if (syncing) return note("Önceki işlem sürüyor. Birazdan tekrar dene.");
  const startingPage = location.pathname;
  const originalDialog = box.firstElementChild;
  syncing = true;
  const submit = box.querySelector("form button.primary");
  if (submit) submit.disabled = true;
  try {
    const result = await requestRecipes(action, payload);
    if (action === "save") clearDraft(payload.id, viewer.id);
    applyResponse(result);
    if (action !== "state") updates?.postMessage("recipes");
    if (action === "react") return refreshFavorite(payload.id, detail);
    if (["delete", "save"].includes(action) && activeAuthor &&
        !recipes.some((r) => r.authorSlug === activeAuthor)) {
      renderRoute();
      return;
    }
    if (action !== "state" && (location.pathname !== startingPage ||
        (box.open && originalDialog !== box.firstElementChild))) {
      cards();
      return;
    }
    box.close();
    if (action === "state") {
      renderRoute();
      if (!viewer && location.hash === "#admin-kurulum") registerDialog();
    }
    else if (next !== page || action === "restore" || (action === "save" && !payload.id)) go(next);
    else {
      cards();
      if (action === "save" && !$("star-" + result.recipe.id)) go("Tüm Tarifler");
    }
    if (action === "restore") note("Tarif geri yüklendi.");
    if (action === "delete") {
      try { localStorage.removeItem("prep:" + viewer.id + ":" + payload.id); } catch {}
      note("Tarif çöp kutusuna taşındı.");
    }
    if (action === "save") note(result.warning ? "Tarif kaydedildi. " + result.warning : "Tarif kaydedildi.");
  } catch (error) {
    if (action === "state")
      root.innerHTML =
        '<div class="panel">Tarifler yüklenemedi. <button onclick="sync()">Tekrar dene</button></div>';
    if (error.status === 401 && viewer) {
      note("Oturumun sona erdi veya değişti. Açık form varsa içeriğini koruyup sayfayı yenile.");
      if (box.open && !$("renew")) {
        const renew = document.createElement("button");
        renew.id = "renew";
        renew.type = "button";
        renew.textContent = "Sayfayı yenile";
        renew.onclick = () => location.reload();
        box.append(renew);
      }
      return;
    }
    note(
      error.name === "TimeoutError" ? "Yanıt gecikti. Tekrar denemeden önce kaydı kontrol et." :
      error instanceof TypeError || error instanceof SyntaxError
        ? "Bağlantıyı kontrol edip tekrar dene."
        : error.message,
    );
  } finally {
    syncing = false;
    if (submit) submit.disabled = false;
  }
}

const btn = (t, f, k = "") =>
  `<button type="button" class="${k}" onclick="${f}">${esc(t)}</button>`;
const field = (n, t, v = "", type = "text", extra = "") =>
  `<label>${t}<input name="${n}" type="${type}" value="${esc(v)}" ${extra}></label>`;

const form = (fn, content, label = "Kaydet") =>
  `<form onsubmit="event.preventDefault();${fn}(Object.fromEntries(new FormData(this)))">${content}<p id="err" class="danger"></p><button class="primary">${label}</button></form>`;
function stopRecipeVideo() {
  const video = box.querySelector("video");
  if (!video) return;
  video.pause();
  video.removeAttribute("src");
  video.load();
  video.remove();
}
box.addEventListener("close", () => {
  stopRecipeVideo();
  if (!box.open && location.pathname.startsWith("/tarif/")) location.replace("/");
});

function discardEditor() {
  if (!box.open || !box.querySelector("form[data-dirty]")) return true;
  box.querySelector("form").flushDraft?.();
  return confirm("Değişiklikler tarife kaydedilmedi. Formu kapatmak istiyor musun?");
}
function closeDialog() {
  if (discardEditor()) box.close();
}
box.addEventListener("cancel", event => {
  if (!discardEditor()) event.preventDefault();
});
window.addEventListener("beforeunload", event => {
  if (box.open && box.querySelector("form[data-dirty]")) {
    box.querySelector("form").flushDraft?.();
    event.preventDefault();
    event.returnValue = true;
  }
});

function modal(html) {
  stopRecipeVideo();
  box.innerHTML =
    btn("×", "closeDialog()", "close") +
    html +
    '<div role="alert" id="warning" class="danger"></div>';
  box.querySelector(".close").setAttribute("aria-label", "Kapat");
  const heading = box.querySelector("h2");
  if (heading) {
    heading.id = "dialogTitle";
    box.setAttribute("aria-labelledby", heading.id);
  }
  if (!box.open) box.showModal();
  if (heading && box.querySelector(".profilePanel, .recipeSheet")) {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
  box.scrollTop = 0;
}
function note(t) {
  if (box.open) {
    $("warning").textContent = t;
    return;
  }
  clearTimeout(timer);
  $("toast").hidden = false;
  $("toast").textContent = t;
  timer = setTimeout(() => ($("toast").hidden = true), 4000);
}

// Theme and navigation
const scheme = matchMedia("(prefers-color-scheme: dark)");
const html = document.documentElement;
function paint() {
  const dark =
    html.dataset.mode === "dark" ||
    (html.dataset.mode === "auto" && scheme.matches);
  html.dataset.shade = dark ? "dark" : "light";
  document.querySelector("meta[name=theme-color]").content = getComputedStyle(
    html,
  )
    .getPropertyValue("--page")
    .trim();
  const toggle = $("lightSwitch");
  if (toggle) {
    toggle.title = dark ? "Açık moda geç" : "Koyu moda geç";
    toggle.setAttribute("aria-label", toggle.title);
    toggle.innerHTML =
      '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8">' +
      (dark
        ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>'
        : '<path d="M20.8 14A9.1 9.1 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z"/>') +
      "</svg>";
  }
}
let preferenceQueue = Promise.resolve();
function chooseTheme(k, v) {
  if (html.dataset[k] === v) return;
  applyTheme(k, v);
  if (!viewer) {
    try { localStorage.setItem("food-" + k, v); } catch {}
    return;
  }
  const account = viewer;
  preferenceQueue = preferenceQueue.then(async () => {
    try {
      await requestRecipes("preference", { account: account.id, setting: k, value: v });
      account[k] = v;
    } catch {
      if (viewer === account && html.dataset[k] === v) applyTheme(k, account[k]);
      note("Görünüm kaydedilemedi. Bağlantını ve oturumunu kontrol et.");
    }
  });
}

function applyTheme(k, v) {
  html.dataset[k] = v;
  paint();
  document
    .querySelectorAll("[data-setting]")
    .forEach((b) =>
      b.setAttribute(
        "aria-pressed",
        html.dataset[b.dataset.setting] === b.value,
      ),
    );
}
function appearance(fromAccount = false) {
  const options = (k, list) =>
    list
      .map(
        ([value, title]) =>
          `<button type="button" data-setting="${k}" value="${value}" aria-pressed="${html.dataset[k] === value}" onclick="chooseTheme(this.dataset.setting,this.value)">${title}</button>`,
      )
      .join("");
  modal(
    `<section class="settings">${fromAccount ? accountBack() : ""}<h2>Görünüm</h2><h3>Renk teması</h3><div class="row">${options(
      "palette",
      [
        ["wine", "Bordo"],
        ["sage", "Adaçayı"],
        ["plum", "Mürdüm"],
      ],
    )}</div><h3>Ekran modu</h3><div class="row">${options("mode", [
      ["light", "Açık"],
      ["dark", "Koyu"],
      ["auto", "Sistem"],
    ])}</div><p class="muted">${viewer ? "Görünüm ayarların hesabına kaydedilir." : "Seçimin bu tarayıcıda saklanır."}</p>${btn("Tamam", "box.close()", "primary")}</section>`,
  );
}
scheme.addEventListener("change", paint);
paint();

const authorKey = (name) =>
  lower(name.normalize("NFC").trim().replace(/\s+/g, " "));
const authorLink = (recipe) => "/tarif-sahibi/" + recipe.authorSlug;
let activeAuthor = "";

function renderRoute() {
  box.close();
  const legacy = location.hash.startsWith("#/");
  const path = (legacy ? location.hash.slice(1) : location.pathname).replace(/\/$/, "");
  const detail = /^\/tarif\/(\d+)$/.exec(path);
  if (detail && find(Number(detail[1]))) {
    activeAuthor = "";
    renderPage("Tüm Tarifler", "");
    show(Number(detail[1]));
    return;
  }
  const prefix = "/tarif-sahibi/";
  let author;
  if (path.startsWith(prefix)) {
    try {
      const key = decodeURIComponent(path.slice(prefix.length));
      author = recipes.find((r) => legacy
        ? authorKey(ownerName(r)) === authorKey(key)
        : r.authorSlug === key);
    } catch {
      // Invalid percent encoding is handled like a missing author.
    }
  }
  activeAuthor = author?.authorSlug || "";
  const mine = viewer && path === "/tariflerim";
  const favorite = viewer && path === "/favoriler";
  const target = mine ? "/tariflerim" : author ? authorLink(author) : favorite ? "/favoriler" : "/";
  if (legacy || location.pathname !== target)
    history.replaceState(null, "", target);
  const label = author ? displayCase(ownerName(author)) : "";
  document.title = (label || (mine ? "Tariflerim" : favorite ? "Favoriler" : "Yemek Tarifleri ve Porsiyon Hesaplama")) + " | Malikcan Sağlık Food List";
  renderPage(mine ? "Tariflerim" : author ? "Yazar" : favorite ? "Favoriler" : "Tüm Tarifler", label);
  if (!author && path.startsWith(prefix))
    note("Bu tarif sahibine ait tarif bulunamadı. Tüm tariflere döndün.");
}

function navigate(target) {
  if (!discardEditor()) return;
  if (location.pathname.startsWith("/tarif/")) return location.assign(target);
  if (location.pathname !== target) history.pushState(null, "", target);
  renderRoute();
}

function go(view) {
  navigate(view === "Tariflerim" ? "/tariflerim" : view === "Favoriler" ? "/favoriler" : "/");
}

document.addEventListener("click", (event) => {
  const link = event.target.closest("a.byline, a.brand, a.cardPhoto, a.recipeLink");
  if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (link.matches(".cardPhoto, .recipeLink")) show(Number(link.pathname.split("/").pop()));
  else navigate(link.pathname);
});
window.addEventListener("popstate", () => {
  if (discardEditor()) renderRoute();
  else history.pushState(null, "", renderedPath);
});
let renderedPath = location.pathname;

let listView = false;
try { listView = localStorage.getItem("food-layout") === "list"; } catch {}

function setLayout(list, remember = true) {
  listView = list;
  $("cards").classList.toggle("collection", list);
  $("cards").classList.toggle("grid", !list);
  $("galleryView").setAttribute("aria-pressed", String(!list));
  $("listView").setAttribute("aria-pressed", String(list));
  if (!remember) return;
  try { localStorage.setItem("food-layout", list ? "list" : "grid"); } catch {}
}

function catalogToolbar(title, home) {
  const tool = (id, label, path) => `<button type="button" id="${id}" aria-label="${label}" title="${label}">
    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg></button>`;
  return `<div class="catalogTitle">
    <h1>${esc(title)} <sup id="count" aria-live="polite"></sup></h1>
    <label role="search">
      <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
      <input class="search" type="search" aria-label="Tarif, malzeme veya tarif sahibi ara"
        placeholder="Tarif veya malzeme ara…" oninput="query=this.value.trim();cards()">
    </label>
  </div>
  <div class="catalogBar">
    <div class="tags" id="filters"></div>
    <div class="catalogTools">
      ${home ? tool("suggest", "Rastgele tarif öner", "M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-3.5M14 9c1.5-2 2.5-3 4-3h3m-3-3 3 3-3 3") +
        tool("bookLaunch", "Tarif kitabını aç", navIcons.Tariflerim) : ""}
      ${tool("galleryView", "Galeri görünümü", "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z")}
      ${tool("listView", "Liste görünümü", "M2 5h20M2 12h20M2 19h20")}
    </div>
  </div>`;
}

const heartPath = "M12 21 3.5 12a5.5 5.5 0 0 1 8.5-7 5.5 5.5 0 0 1 8.5 7Z";
const navIcons = {
  "Tüm Tarifler": "M3 10 12 3l9 7v11h-6v-7H9v7H3Z",
  Tariflerim: "M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15",
  Favoriler: heartPath,
  account: "M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21v-2a8 6 0 0 1 16 0v2",
};
function navButton(label, action, icon) {
  return `<button type="button" class="${page === label ? "active" : "plain"}" onclick="${action}">
    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icon}"/></svg>${esc(label)}</button>`;
}

function renderPage(n, label) {
  renderedPath = location.pathname;
  page = n;
  cat = query = "";
  window.scrollTo(0, 0);
  const tabs = viewer ? ["Tüm Tarifler", "Tariflerim", "Favoriler"] : ["Tüm Tarifler"];
  const account = viewer?.admin ? "Yönetici" : "Hesabım";
  $("nav").innerHTML =
    '<a href="/" class="brand">Food List</a>' +
    '<div class="navPages">' +
    tabs.map(x => navButton(x, `go('${x}')`, navIcons[x])).join("") +
    (viewer ? navButton(account, "accountDialog()", navIcons.account) : "") + '</div>' +
    (viewer ? btn("+ Tarif ekle", "edit()", "primary") :
      btn("Kayıt ol", "registerDialog()", "plain") + btn("Giriş yap", "accountDialog()", "primary")) +
    '<div class="tools"><button type="button" aria-label="Tema" title="Tema" onclick="appearance()"><span class="swatch"></span><span>Tema</span></button><button type="button" id="lightSwitch" onclick="chooseTheme(&quot;mode&quot;,html.dataset.shade===&quot;dark&quot;?&quot;light&quot;:&quot;dark&quot;)"></button></div>';
  $("nav").classList.toggle("member", Boolean(viewer));
  paint();
  $("nav").querySelector(".active")?.setAttribute("aria-current", "page");

  const home = n === "Tüm Tarifler";
  root.innerHTML = `<button id="refreshList" type="button" hidden onclick="location.reload()">Değişiklikler var · Sayfayı yenile</button>` +
    catalogToolbar(activeAuthor ? label + " · Tarifler" : home ? "Tarifler" : n, home) +
    '<div id="cards"></div>';
  $("galleryView").onclick = () => setLayout(false);
  $("listView").onclick = () => setLayout(true);
  setLayout(listView, false);
  cards();
}
const categories = [
  "Çorba",
  "Salata",
  "Makarna",
  "Noodle",
  "Ramen",
  "Risoni",
  "Ravioli",
  "Et",
  "Tavuk",
  "Ciğer",
  "Böbrek",
  "Balık",
  "Garnitür",
  "Sos",
];
// Ingredient signatures in reading order on the four 2 × 2 photo sheets.
const dishSlots = new Map([
  1727506741, 1494413355, 2341146825, 1096192158,
  2704483403, 1392081258, 2276887176, 3902125067,
  701583294, 1282297174, 733113244, 3655569386,
  4236759574, 2502830427, 2912978434,
].map((key, i) => [key, i]));

function dishPicture(slot) {
  if (slot == null) return "";
  const sheet = Math.floor(slot / 4);
  const position = (slot % 2 * 100) + "% " + (Math.floor(slot / 2) % 2 * 100) + "%";
  return `<span aria-hidden="true" class="dish" style="background-image:url('/media/plates-${sheet}.webp');background-position:${position}"></span>`;
}
const slotCache = new WeakMap();
function dishSlot(recipe) {
  if (!slotCache.has(recipe)) slotCache.set(recipe, dishSlots.get(curatedSource(recipe)?.id));
  return slotCache.get(recipe);
}
function recipePicture(recipe) {
  return pic(recipe.photo) || dishPicture(dishSlot(recipe));
}
function filterChip(x) {
  const selected = x === cat;
  return `<button type="button" class="${selected ? "active" : ""}" aria-pressed="${selected}" data-category="${esc(x)}">${esc(displayCase(x || "Tümü"))}</button>`;
}
function ownerName(recipe) {
  return recipe.author?.trim() || "Malikcan Sağlık";
}
function byline(recipe) {
  return `<a class="byline" href="${esc(authorLink(recipe))}"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2" stroke-linecap="round"/></svg><span>Tarif sahibi <strong>${esc(displayCase(ownerName(recipe)))}</strong></span></a>`;
}

function clearFilters() {
  cat = query = "";
  const input = root.querySelector(".search");
  input.value = "";
  cards();
  input.focus();
}

const cardCache = new WeakMap();
function cardNode(recipe) {
  let node = cardCache.get(recipe);
  if (!node) {
    const template = document.createElement("template");
    template.innerHTML = card(recipe);
    node = template.content.firstElementChild;
    cardCache.set(recipe, node);
  }
  return node;
}

function renderCards(container, visible) {
  // Keep existing DOM nodes, focus and loaded images for matching cards.
  let cursor = container.firstElementChild;
  for (const recipe of visible) {
    const node = cardNode(recipe);
    if (cursor !== node) container.insertBefore(node, cursor);
    cursor = node.nextElementSibling;
  }
  while (cursor) {
    const next = cursor.nextElementSibling;
    cursor.remove();
    cursor = next;
  }
}

function openBook(list) {
  if (!list.length) return;
  modal(`<section class="cookbook" tabindex="-1">
    <h2>Tarif kitabı</h2>
    <div class="spread"></div>
    <div class="bookControls">
      <button aria-label="Önceki tarif">←</button>
      <span role="status"></span>
      <button aria-label="Sonraki tarif">→</button>
    </div>
  </section>`);
  const book = box.querySelector(".cookbook");
  const spread = book.querySelector(".spread");
  const [prev, next] = book.querySelectorAll("button");
  const status = book.querySelector('[role="status"]');
  let index = 0, turning = false;
  function draw() {
    const recipe = list[index];
    const names = displayIngredients(recipe).slice(0, 5).map(row => displayCase(row.name));
    spread.innerHTML = `
      <div class="bookPhoto">${recipePicture(recipe) || "<em>Food List</em>"}</div>
      <div class="bookText">
        <small>${esc(displayCase(recipe.cat))}</small>
        <h3>${esc(displayCase(recipe.title))}</h3>
        <i>${esc(ownerName(recipe))}</i>
        <p>${esc(names.join(" · "))}</p>
        <button class="primary">Tarifi gör →</button>
      </div>`;
    spread.querySelector("button").onclick = () => show(recipe.id);
    status.textContent = (index + 1) + " / " + list.length + " · " + displayCase(recipe.title);
    prev.disabled = !index;
    next.disabled = index === list.length - 1;
  }
  async function turn(direction) {
    if (turning || !list[index + direction]) return;
    const old = [...spread.children];
    index += direction;
    if (book.contains(document.activeElement)) book.focus({preventScroll: true});
    draw();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    turning = true;
    const single = matchMedia("(max-width: 680px)").matches;
    // Both sides pivot at the spine. Keep the stationary page under the leaf.
    const front = single ? document.createElement("div") : old[direction > 0 ? 1 : 0];
    if (single) {
      front.className = "singleLeaf";
      front.append(...old);
    }
    front.inert = true;
    front.classList.add("turnFront");
    const back = single ? null : spread.children[direction > 0 ? 0 : 1];
    spread.append(front);
    const side = direction > 0 ? "right" : "left";
    front.style[side] = "0";
    const pivot = direction > 0 ? "left" : "right";
    front.style.transformOrigin = pivot;
    const options = {duration: single ? 440 : 340, fill: "both"};
    const animations = [front.animate([
      {transform: "rotateY(0)", filter: "brightness(1)"},
      {transform: "rotateY(" + (-direction * 90) + "deg)", filter: "brightness(.66)"}
    ], {...options, easing: "ease-in"})];
    if (back) animations.push(back.animate([
      {transform: "rotateY(" + direction * 90 + "deg)", filter: "brightness(.66)"},
      {transform: "rotateY(0)", filter: "brightness(1)"}
    ], {...options, delay: options.duration, easing: "ease-out"}));
    await Promise.allSettled(animations.map(animation => animation.finished));
    front.remove();
    animations.forEach(animation => animation.cancel());
    turning = false;
  }
  prev.onclick = () => turn(-1);
  next.onclick = () => turn(1);
  book.onkeydown = event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      turn(event.key === "ArrowRight" ? 1 : -1);
    }
  };
  let start, lastWheel = -Infinity;
  spread.onpointerdown = e => { start = [e.clientX, e.clientY]; };
  spread.onpointercancel = () => { start = null; };
  spread.onpointerup = e => {
    if (!start) return;
    const dx = e.clientX - start[0], dy = e.clientY - start[1];
    start = null;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy))) turn(dx < 0 ? 1 : -1);
  };
  spread.onwheel = e => {
    if (e.ctrlKey || box.scrollHeight > box.clientHeight + 1) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 2) return;
    e.preventDefault();
    if (e.timeStamp - lastWheel > 350) turn(Math.sign(delta));
    lastWheel = e.timeStamp;
  };
  draw();
  book.focus();
}

function orderGallery(items) {
  // Keep new recipes in their positions while arranging the original collection.
  const originals = [];
  for (const [index, recipe] of items.entries()) {
    const slot = dishSlot(recipe);
    if (slot != null) originals.push({index, slot, recipe});
  }
  const sorted = originals.slice().sort((a, b) => a.slot - b.slot);
  originals.forEach(({index}, i) => items[index] = sorted[i].recipe);
}

function cards() {
  const available = new Set();
  const matches = [];
  const terms = searchKey(query).split(/\s+/).filter(Boolean);
  for (const recipe of recipes) {
    if (page === "Tariflerim" && recipe.authorSlug !== viewer.slug) continue;
    if (activeAuthor) {
      if (recipe.authorSlug !== activeAuthor) continue;
    } else if (page === "Favoriler" && !recipe.fav) continue;
    // Keep categories visible even when a search has no matches.
    available.add(recipe.cat);
    if (terms.length) {
      const haystack = searchable(recipe);
      if (!terms.every(term => haystack.includes(term))) continue;
    }
    matches.push(recipe);
  }
  const cats = ["", ...available];
  if (!available.has(cat)) cat = "";
  if (page === "Tüm Tarifler" && !cat && !query) orderGallery(matches);
  const visible = cat ? matches.filter(recipe => recipe.cat === cat) : matches;
  const filters = $("filters");
  const filterKey = JSON.stringify(cats);
  if (filters.dataset.signature !== filterKey) {
    filters.innerHTML = cats.map(filterChip).join("");
    filters.dataset.signature = filterKey;
    filters.onclick = event => {
      const chip = event.target.closest("button[data-category]");
      if (!chip || chip.dataset.category === cat) return;
      cat = chip.dataset.category;
      cards();
    };
  } else {
    for (const chip of filters.children) {
      const selected = chip.dataset.category === cat;
      if (selected === chip.classList.contains("active")) continue;
      chip.classList.toggle("active", selected);
      chip.setAttribute("aria-pressed", String(selected));
    }
  }
  const suggest = $("suggest");
  if (suggest) {
    $("bookLaunch").disabled = !visible.length;
    $("bookLaunch").onclick = () => openBook(visible);
    suggest.disabled = visible.length === 0;
    suggest.onclick = () => {
      if (visible.length) show(visible[Math.floor(Math.random() * visible.length)].id);
    };
  }
  $("count").textContent = visible.length;
  $("cards").classList.toggle("mosaic", visible.length >= 5 && !cat && !query && (visible[0].photo || dishSlot(visible[0]) != null));
  if (visible.length) return renderCards($("cards"), visible);
  $("cards").innerHTML =
    (!query && !cat && page === "Tariflerim" ? `<div class="panel">Henüz tarif eklemedin. ${btn("İlk tarifini ekle", "edit()", "primary")}</div>` : "") ||
    (!query && !cat && page === "Favoriler" ? `<div class="panel">Henüz favorin yok. Tarifleri kalp simgesine dokunarak favorilerine ekleyebilirsin.</div>` : "") ||
    (cat || query
      ? `<div class="panel">Bu aramayla eşleşen tarif yok. ${btn("Filtreleri temizle", "clearFilters()", "plain")}</div>`
      : '<div class="panel">Henüz tarif eklenmedi.</div>');
}
function pic(x) {
  if (/^\/photo\/\d+\/\d+$/.test(x)) return `<img loading="lazy" decoding="async" src="${x}" alt="">`;
  return /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(x)
    ? `<img src="${x}" alt="">`
    : "";
}
function card(recipe) {
  const { id, title, fav } = recipe;
  const image = recipePicture(recipe);
  return `<article><div class="cardHeading">
    <a class="cardPhoto" tabindex="-1" aria-hidden="true" href="/tarif/${id}">${image || '<span class="placeholder">Food List</span>'}</a>
    <button id="star-${id}" class="heart" aria-label="${esc(displayCase(title))} favorisi" aria-pressed="${fav}" onclick="react(${id},false)">
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${heartPath}"/></svg>
    </button>
    <h3><a class="recipeLink" href="/tarif/${id}">${esc(displayCase(title))}</a></h3></div>
    <span class="muted cardmeta">${esc(displayCase(recipe.cat))}${recipe.serv ? " · " + esc(recipe.serv) + " kişilik" : ""}</span>
    <div class="foot row">
      ${byline(recipe)}
      ${btn("Tarifi gör →", `show(${id})`)}
    </div>
  </article>`;
}

function recipeVideo(id) {
  if (id !== 12 || !lower(find(id)?.title).includes("ramen")) return "";
  return `<section class="recipe-film">
    <button type="button" class="film-launch" onclick="playRamen(this)">▷ Videoyu izle</button>
  </section>`;
}

function playRamen(button) {
  const video = document.createElement("video");
  video.controls = true;
  video.playsInline = true;
  video.setAttribute(
    "aria-label",
    "Tavuklu ve Sebzeli Ramen · Türkçe sesli tarif",
  );
  video.src = "/media/ramen.mp4";
  video.addEventListener(
    "error",
    () => {
      if (!video.isConnected) return;
      video.replaceWith(button);
      note("Video açılamadı. Tekrar deneyebilirsin.");
    },
    { once: true },
  );
  button.replaceWith(video);
  video.play().catch(() => {
    /* Native controls remain available. */
  });
  video.scrollIntoView({ block: "nearest" });
}

async function loadDirections(recipe, plan) {
  modal('<p id="loadingSteps" role="status">Hazırlanış yükleniyor…</p>');
  const status = $("loadingSteps");
  try {
    const { steps } = await requestRecipes("steps", { id:recipe.id, revision:recipe.revision });
    recipe.steps = steps;
    if (status.isConnected && box.open && find(recipe.id) === recipe) show(recipe.id, plan);
  } catch (error) {
    if (!status.isConnected || !box.open) return;
    const stale = error.status === 409;
    modal(`<p role="status">${esc(stale ? error.message : "Hazırlanış yüklenemedi.")}</p>
      ${stale ? btn("Listeyi yenile", "location.reload()") : btn("Tekrar dene", `show(${recipe.id})`)}
      ${btn("Kapat", "box.close()")}`);
  }
}

function show(id, plan) {
  const recipe = find(id);
  if (!recipe) return note("Tarif bulunamadı.");
  if (!recipe.steps) return loadDirections(recipe, plan);
  plan ??= portionPlan(recipe);
  const { title, fav, steps } = recipe;
  const picture = recipePicture(recipe);
  const rows = displayIngredients(recipe);
  modal(`
    <section class="recipeSheet" id="detail-${id}">
      <div class="intro">
        <small class="categoryLabel">${esc(displayCase(recipe.cat))}</small>
        <h2>${esc(displayCase(title))}</h2>
        ${byline(recipe)}
        <div class="row recipeActions">
          ${steps.length ? '<button type="button" id="cook" class="primary">Adım adım izle</button>' : ""}
          ${plan.profile ? calorieButton(recipe) : ""}
          ${recipeVideo(id)}
          <button type="button" id="detailFavorite" aria-pressed="${fav}" onclick="react(${id})">${fav ? "★ Favoride" : "☆ Favori"}</button>
          ${recipe.canEdit ? btn("Düzenle", `edit(${id})`) + btn("Sil", `deleteRecipe(${id})`, "danger") : ""}
        </div>
        ${picture ? `<div class="cover">${picture}</div>` : ""}
        ${plan.profile ? '<div id="servingSummary"></div>' : ""}
      </div>
      <div class="recipeBody">
        <div class="jump">
          ${btn("Malzemeler ↓", "$('prepCount').closest('section').scrollIntoView()")}
          ${btn("Yapılışı ↓", "$('method').scrollIntoView()")}
        </div>
        ${ingredientList(recipe, plan, rows)}
        <section id="method">
          <div class="row"><h3>Yapılışı</h3><small id="stepCount" role="status"></small>
            <button type="button" aria-label="Metni küçült">A−</button>
            <button type="button" aria-label="Metni büyüt">A+</button>
          </div>
          <ol class="directions">${steps.map((step, i) => `<li><button type="button" aria-label="${i+1}. adımı tamamla" aria-pressed="false"></button><span>${esc(displayCase(step))}</span></li>`).join("")}</ol>
        </section>
        ${plan.profile ? nutritionPanel(recipe, plan) : ""}
      </div>
    </section>`);
  bindIngredients(recipe, rows);
  bindDirections(recipe);
  bindPortions(recipe, plan, rows);
}

function bindDirections(recipe) {
  const list = box.querySelector(".directions");
  const sizes = $("method").querySelectorAll(".row button");
  let size = 19;
  sizes.forEach((button, i) => button.onclick = () => {
    size += i ? 2 : -2;
    list.style.fontSize = size + "px";
    sizes[0].disabled = size <= 15;
    sizes[1].disabled = size >= 25;
  });
  const key = ["steps", viewer?.id ?? "guest", recipe.id, recipe.revision].join(":");
  const buttons = [...list.querySelectorAll("button")];
  let done = new Set();
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (Array.isArray(saved)) done = new Set(saved.filter(i => Number.isInteger(i) && buttons[i]));
  } catch {}
  const cook = $("cook");
  if (cook) cook.onclick = () => openGuide(list);
  function updateSteps() {
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(done.has(i))));
    if (cook) cook.textContent = done.size === 0 ? "Adım adım izle" :
      done.size === buttons.length ? "Adımları gör" : "Devam et · " + done.size + "/" + buttons.length;
    $("stepCount").textContent = done.size + " / " + buttons.length + " adım";
  }
  updateSteps();
  list.onclick = event => {
    const button = event.target.closest("button");
    if (!button) return;
    const index = buttons.indexOf(button);
    if (done.has(index)) done.delete(index);
    else done.add(index);
    updateSteps();
    try { sessionStorage.setItem(key, JSON.stringify([...done])); } catch {}
  };
}

function openGuide(list) {
  const steps = [...list.querySelectorAll("li")];
  const pending = row => row.querySelector("button").getAttribute("aria-pressed") === "false";
  let index = Math.max(0, steps.findIndex(pending));
  const guide = document.createElement("dialog");
  guide.className = "guide";
  guide.setAttribute("aria-label", "Adım adım yapılışı");
  guide.innerHTML = `
    <button type="button" class="plain" aria-label="Adım görünümünü kapat">×</button>
    <div aria-live="polite"><small></small><p></p></div>
    <details><summary>Malzemeler · ${esc($("people").value)} kişilik</summary><ul></ul></details>
    <footer><button type="button">← Önceki</button><button type="button" class="primary"></button></footer>`;
  const [close, previous, next] = guide.querySelectorAll("button");
  const ingredients = guide.querySelector("ul");
  for (const row of box.querySelectorAll(".prepItems label")) {
    const item = document.createElement("li");
    item.textContent = [row.querySelector("span").textContent, row.querySelector("strong").textContent].filter(Boolean).join(" · ");
    ingredients.append(item);
  }
  function render() {
    const current = steps[index];
    guide.querySelector("small").textContent = current ? `${index + 1}. adım / ${steps.length}` : "Tamamlandı";
    guide.querySelector("p").textContent = current ? current.querySelector("span").textContent : "Afiyet olsun!";
    previous.disabled = index === 0;
    next.textContent = !current ? "Tarife dön" : index === steps.length - 1 ? "Tamamla ✓" : "Sonraki adım →";
    guide.scrollTop = 0;
  }
  close.onclick = () => guide.close();
  previous.onclick = () => { index--; render(); };
  next.onclick = () => {
    if (!steps[index]) return guide.close();
    if (pending(steps[index])) steps[index].querySelector("button").click();
    index++;
    if (index === steps.length && steps.some(pending)) index = steps.findIndex(pending);
    render();
  };
  guide.onclose = () => guide.remove();
  box.append(guide);
  render();
  guide.showModal();
  next.focus({preventScroll:true});
}

function deleteRecipe(id) {
  const recipe = find(id);
  if (confirm(`“${recipe.title}” çöp kutusuna taşınsın mı? 30 gün içinde hesabından geri alabilirsin.`))
    sync("delete", { id, revision: recipe.revision });
}
function react(id, detail = true) {
  if (!viewer) return accountDialog();
  sync("react", { id, favorite: !find(id).fav }, page, detail ? id : 0);
}
sync();
