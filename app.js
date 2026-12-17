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
    signal: AbortSignal.timeout(25000),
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
  const favorite = find(id).fav;
  const star = cardCache.get(find(id))?.querySelector("#star-" + id);
  if (page === "Favoriler") cards();
  if (star) {
    star.setAttribute("aria-pressed", String(favorite));
    star.textContent = favorite ? "★" : "☆";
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
  const link = event.target.closest("a.byline, a.brand");
  if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  navigate(link.pathname);
});
window.addEventListener("popstate", () => {
  if (discardEditor()) renderRoute();
  else history.pushState(null, "", renderedPath);
});
let renderedPath = location.pathname;

function recipeSearch(home) {
  const input = `<input class="search" type="search" aria-label="Tarif, malzeme veya tarif sahibi ara"
    placeholder="${home ? "Tarif, malzeme ara" : "Tarif, malzeme veya tarif sahibi ara"}"
    oninput="query=this.value.trim();cards()">`;
  if (!home) return input;
  return `<section class="hero"><div>
    <small>Herkesin mutfağı</small>
    <h1>Bugün ne pişirsek?</h1>
    <div class="heroSearch" role="search">
      <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
      ${input}
      <button type="button" id="suggest" aria-label="Rastgele tarif öner" title="Rastgele tarif öner">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-3.5M14 9c1.5-2 2.5-3 4-3h3m-3-3 3 3-3 3"/></svg>
        <span>Tarif öner</span>
      </button>
    </div></div>${$("art").innerHTML}</section>`;
}

function renderPage(n, label) {
  renderedPath = location.pathname;
  page = n;
  cat = query = "";
  window.scrollTo(0, 0);
  $("nav").innerHTML =
    '<a href="/" class="brand"><img alt="" src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjEwIDcgMjk0IDI5NCIgd2lkdGg9IjI5NCIgaGVpZ2h0PSIyOTQiPgo8cmVjdCB4PSIxMCIgeT0iNyIgd2lkdGg9IjI5NCIgaGVpZ2h0PSIyOTQiIHJ4PSI2MCIgZmlsbD0iI2Y3ZWVlOSIvPgo8ZyBmaWxsPSIjNWIyMDI0Ij4KPHBhdGggZD0iTTk2IDc3LjUgMTI2IDQ3QzE0NiAyNyAxNzYgMjYgMTk3IDQ3TDI3MSAxMjFRMzAyIDE1NiAyNzEgMTkxTDE5NyAyNjVDMTc2IDI4NiAxNDYgMjg2IDEyNiAyNjVMNTIgMTkxQzMyIDE3MSAzMiAxNDEgNTIgMTIxTDgxIDkyIDY0IDc3IDI5IDQyUTI0IDM3IDMwIDMyTDM2IDI2IDQyIDI1IDMyIDM2UTMwIDM4IDMzIDQxTDY4IDc2IDgyIDg4IDk2IDEwMlE5OSAxMDYgMTAyIDEwNUwxMDcgMTEwQzgzIDEzOSA4NiAxODEgMTEzIDIwNkE3MCA3MCAwIDEgMCAxMTcgMTAxTDExMSA5NSAxMTIgOTJaIi8+CjxwYXRoIGQ9Ik00NSAzNlE0OCAzNCA1MSAzN0w1MyA0MFE1NSA0MyA1MSA0Nkw0NyA0NyA1MCA0MloiLz4KPHBhdGggZD0iTTEyNyAxMDJBNjQgNjQgMCAxIDEgMTg4IDIxM0E2MiA2MiAwIDAgMCAxMjcgMTAyWiIvPgo8L2c+PC9zdmc+DQo="><span>Malikcan Sağlık <em>Food List</em></span></a>' +
    (viewer ? ["Tüm Tarifler", "Tariflerim", "Favoriler"] : ["Tüm Tarifler"])
      .map((x) => btn(x, "go('" + x + "')", page === x ? "active" : "plain"))
      .join("") +
    (viewer ? btn("+ Tarif ekle", "edit()", "primary") : btn("Kayıt ol", "registerDialog()", "plain")) +
    btn(viewer ? (viewer.admin ? "Yönetici" : "Hesabım") : "Giriş yap", "accountDialog()", viewer ? "plain" : "primary") +
    '<div class="tools"><button type="button" aria-label="Tema" title="Tema" onclick="appearance()"><span class="swatch"></span><span>Tema</span></button><button type="button" id="lightSwitch" onclick="chooseTheme(&quot;mode&quot;,html.dataset.shade===&quot;dark&quot;?&quot;light&quot;:&quot;dark&quot;)"></button></div>';
  paint();
  $("nav").querySelector(".active")?.setAttribute("aria-current", "page");

  root.innerHTML =
    (n === "Tüm Tarifler" ? recipeSearch(true) : "") +
    `<button id="refreshList" type="button" hidden onclick="location.reload()">Değişiklikler var · Sayfayı yenile</button><div class="row between"><h2>${activeAuthor ? esc(label) + " · Tarifler" : n} <span class="muted" id="count" aria-live="polite"></span></h2>${n === "Tüm Tarifler" ? "" : recipeSearch(false)}</div><div class="tags row" id="filters"></div><div id="cards" class="grid"></div>`;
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
const categoryColors = [
  "#bd4b13",
  "#378348",
  "#ba8210",
  "#ad403e",
  "#cf5c87",
  "#008881",
  "#8745af",
  "#913049",
  "#907040",
  "#77453d",
  "#654dac",
  "#286bb3",
  "#738423",
  "#ac3277",
];
function paintCategory(c) {
  let i = categories.indexOf(c);
  if (!c) return "";
  const color =
    categoryColors[i] || "hsl(" + (signature({ title: c }) % 360) + " 58% 43%)";
  return ' class="foodTone" style="--tone:' + color + '"';
}
function filterChip(x) {
  const k = x === cat;
  return `<button type="button" ${paintCategory(x).replace("foodTone", k ? "foodTone active" : "foodTone") || 'class="' + (k ? "active" : "") + '"'} aria-pressed="${k}" onclick="cat=${esc(JSON.stringify(x))};cards()">${esc(displayCase(x || "Tümü"))}</button>`;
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

function cards() {
  const available = new Set();
  const list = [];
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
    list.push(recipe);
  }
  const cats = ["", ...available];
  if (!cats.includes(cat)) cat = "";
  const filters = $("filters");
  const filterKey = JSON.stringify([cats, cat]);
  if (filters.dataset.signature !== filterKey) {
    filters.innerHTML = cats.map(filterChip).join("");
    filters.dataset.signature = filterKey;
  }
  const visible = cat ? list.filter((recipe) => recipe.cat === cat) : list;
  const suggest = $("suggest");
  if (suggest) {
    suggest.disabled = visible.length === 0;
    suggest.onclick = () => {
      if (visible.length) show(visible[Math.floor(Math.random() * visible.length)].id);
    };
  }
  $("count").textContent = visible.length;
  if (visible.length) return renderCards($("cards"), visible);
  $("cards").innerHTML =
    (!query && !cat && page === "Tariflerim" ? `<div class="panel">Henüz tarif eklemedin. ${btn("İlk tarifini ekle", "edit()", "primary")}</div>` : "") ||
    (!query && !cat && page === "Favoriler" ? `<div class="panel">Henüz favorin yok. Tariflerin üzerindeki yıldızla favorilerine ekleyebilirsin.</div>` : "") ||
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
  const { id, cat, title, fav, ing, steps, photo } = recipe;
  return `<article${paintCategory(cat)}><div class="cardHeading">
    ${pic(photo)}
    <div class="row">
      <span class="tag grow">${esc(displayCase(cat))}</span>
      <button id="star-${id}" class="plain" aria-label="${esc(displayCase(title))} favorisi" aria-pressed="${fav}" onclick="react(${id},false)">${fav ? "★" : "☆"}</button>
    </div>
    <h3><a class="recipeLink" href="/tarif/${id}">${esc(displayCase(title))}</a></h3></div>
    ${byline(recipe)}
    <span class="muted cardmeta">${ingredientDisplayRows(recipe, profileFor(recipe)).length} malzeme · ${steps?.length ?? recipe.stepCount} adım</span>
    <div class="foot row">
      ${calorieButton(recipe)}
      ${btn("Tarifi gör →", `show(${id})`)}
    </div>
  </article>`;
}

function recipeVideo(id) {
  if (id !== 12 || !lower(find(id)?.title).includes("ramen")) return "";
  return `<section class="recipe-film">
    <button type="button" class="film-launch" onclick="playRamen(this)">
      <img src="/media/ramen.jpg" alt="" width="84" height="76">
      <span><strong>Tarifi izle</strong><small>3D animasyon · 30 sn · Türkçe</small></span>
      <svg aria-hidden="true" viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#ffe6bf"/><path d="M16 12L28 20L16 28Z" fill="#64212c"/></svg>
    </button>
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
  const { cat, title, photo, fav, steps } = recipe;
  modal(`
    <section class="recipeSheet"><div id="detail-${id}"${paintCategory(cat)}>
      <small class="tag">${esc(displayCase(cat))}</small>
      <h2>${esc(displayCase(title))}</h2>
      ${pic(photo)}
      ${byline(recipe)}
      <div class="row recipeActions">
        ${plan.profile ? calorieButton(recipe) : ""}
        <button type="button" id="detailFavorite" aria-pressed="${fav}" onclick="react(${id})">${fav ? "★ Favoride" : "☆ Favori"}</button>
        ${recipe.canEdit ? btn("Düzenle", `edit(${id})`) : ""}
        ${recipe.canEdit ? btn("Sil", `deleteRecipe(${id})`, "danger") : ""}
      </div>
      ${recipeVideo(id)}
      ${ingredientList(recipe, plan)}
      <h3>Yapılışı</h3>
      <ol class="directions">${steps.map((step) => `<li>${esc(displayCase(step))}</li>`).join("")}</ol>
    </div></section>`);
  bindIngredients(recipe);
  bindPortions(recipe, plan);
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
