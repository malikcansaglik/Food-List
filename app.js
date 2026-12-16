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
let page = "Tariflerim",
  cat = "",
  query = "",
  photo = "",
  timer;
let syncing = false;
const recipeIndex = new Map();
const searchIndex = new WeakMap();
const find = (id) => recipeIndex.get(id);
const lower = (value) => String(value).toLocaleLowerCase("tr-TR");
function searchable(recipe) {
  if (!searchIndex.has(recipe)) {
    searchIndex.set(
      recipe,
      lower(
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
    method: "POST",
    headers: { "X-Listem": "1", "Content-Type": "application/json" },
    body: JSON.stringify({ a: action, delta: true, ...payload }),
  });
  const result = await response.json();
  if (!response.ok || result.error)
    throw Error(result.error || "İşlem tamamlanamadı.");
  return result;
}

function refreshFavorite(id, detail) {
  const favorite = find(id).fav;
  if (page === "Favoriler") cards();
  const star = $("star-" + id);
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
  const originalDialog = box.firstElementChild;
  syncing = true;
  const submit = box.querySelector("form button.primary");
  if (submit) submit.disabled = true;
  try {
    const result = await requestRecipes(action, payload);
    applyResponse(result);
    if (action === "react") return refreshFavorite(payload.id, detail);
    if (action === "delete" && activeAuthor &&
        !recipes.some((r) => r.authorSlug === activeAuthor)) {
      renderRoute();
      return;
    }
    if (box.open && originalDialog !== box.firstElementChild) {
      cards();
      return;
    }
    box.close();
    if (action === "state") renderRoute();
    else if (next !== page || action === "save") go(next);
    else cards();
  } catch (error) {
    if (action === "state")
      root.innerHTML =
        '<div class="panel">Tarifler yüklenemedi. <button onclick="sync()">Tekrar dene</button></div>';
    note(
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
box.addEventListener("close", stopRecipeVideo);

function modal(html) {
  stopRecipeVideo();
  box.innerHTML =
    btn("×", "box.close()", "close") +
    html +
    '<div role="alert" id="warning" class="danger"></div>';
  box.querySelector(".close").setAttribute("aria-label", "Kapat");
  const heading = box.querySelector("h2");
  if (heading) {
    heading.id = "dialogTitle";
    box.setAttribute("aria-labelledby", heading.id);
  }
  if (!box.open) box.showModal();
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
function chooseTheme(k, v) {
  html.dataset[k] = v;
  try {
    localStorage.setItem("food-" + k, v);
  } catch {}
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
function appearance() {
  const options = (k, list) =>
    list
      .map(
        ([value, title]) =>
          `<button type="button" data-setting="${k}" value="${value}" aria-pressed="${html.dataset[k] === value}" onclick="chooseTheme(this.dataset.setting,this.value)">${title}</button>`,
      )
      .join("");
  modal(
    `<section class="settings"><h2>Görünüm</h2><h3>Renk teması</h3><div class="row">${options(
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
    ])}</div><p class="muted">Seçimin bu tarayıcıda saklanır.</p>${btn("Tamam", "box.close()", "primary")}</section>`,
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
  const favorite = path === "/favoriler";
  const target = author ? authorLink(author) : favorite ? "/favoriler" : "/";
  if (legacy || location.pathname !== target)
    history.replaceState(null, "", target);
  const label = author ? ownerName(author) : "";
  document.title = (label ? label + " · " : "") + "Malikcan Sağlık Food List";
  renderPage(author ? "Yazar" : favorite ? "Favoriler" : "Tariflerim", label);
  if (!author && path.startsWith(prefix))
    note("Bu tarif sahibine ait tarif bulunamadı. Tariflerim sayfasına döndün.");
}

function navigate(target) {
  if (location.pathname !== target) history.pushState(null, "", target);
  renderRoute();
}

function go(view) {
  navigate(view === "Favoriler" ? "/favoriler" : "/");
}

document.addEventListener("click", (event) => {
  const link = event.target.closest("a.byline, a.brand");
  if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  navigate(link.pathname);
});
window.addEventListener("popstate", renderRoute);

function renderPage(n, label) {
  page = n;
  cat = query = "";
  window.scrollTo(0, 0);
  $("nav").innerHTML =
    '<a href="/" class="brand"><img alt="" src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjEwIDcgMjk0IDI5NCIgd2lkdGg9IjI5NCIgaGVpZ2h0PSIyOTQiPgo8cmVjdCB4PSIxMCIgeT0iNyIgd2lkdGg9IjI5NCIgaGVpZ2h0PSIyOTQiIHJ4PSI2MCIgZmlsbD0iI2Y3ZWVlOSIvPgo8ZyBmaWxsPSIjNWIyMDI0Ij4KPHBhdGggZD0iTTk2IDc3LjUgMTI2IDQ3QzE0NiAyNyAxNzYgMjYgMTk3IDQ3TDI3MSAxMjFRMzAyIDE1NiAyNzEgMTkxTDE5NyAyNjVDMTc2IDI4NiAxNDYgMjg2IDEyNiAyNjVMNTIgMTkxQzMyIDE3MSAzMiAxNDEgNTIgMTIxTDgxIDkyIDY0IDc3IDI5IDQyUTI0IDM3IDMwIDMyTDM2IDI2IDQyIDI1IDMyIDM2UTMwIDM4IDMzIDQxTDY4IDc2IDgyIDg4IDk2IDEwMlE5OSAxMDYgMTAyIDEwNUwxMDcgMTEwQzgzIDEzOSA4NiAxODEgMTEzIDIwNkE3MCA3MCAwIDEgMCAxMTcgMTAxTDExMSA5NSAxMTIgOTJaIi8+CjxwYXRoIGQ9Ik00NSAzNlE0OCAzNCA1MSAzN0w1MyA0MFE1NSA0MyA1MSA0Nkw0NyA0NyA1MCA0MloiLz4KPHBhdGggZD0iTTEyNyAxMDJBNjQgNjQgMCAxIDEgMTg4IDIxM0E2MiA2MiAwIDAgMCAxMjcgMTAyWiIvPgo8L2c+PC9zdmc+DQo="><span>Malikcan Sağlık <em>Food List</em></span></a>' +
    ["Tariflerim", "Favoriler"]
      .map((x) => btn(x, "go('" + x + "')", page === x ? "active" : "plain"))
      .join("") +
    btn("+ Tarif ekle", "edit()", "primary") +
    '<div class="tools"><button type="button" aria-label="Tema" title="Tema" onclick="appearance()"><span class="swatch"></span><span>Tema</span></button><button type="button" id="lightSwitch" onclick="chooseTheme(&quot;mode&quot;,html.dataset.shade===&quot;dark&quot;?&quot;light&quot;:&quot;dark&quot;)"></button></div>';
  paint();

  root.innerHTML =
    (n === "Tariflerim"
      ? `<section class="hero"><div><small>Malikcan’ın mutfağı</small><h1>Bugün ne pişirsek?</h1><p>Evdeki malzemelerle bir tarif ara ya da favorilerinden birini seç.</p></div>${$("art").innerHTML}</section>`
      : "") +
    `<div class="row between"><h2>${activeAuthor ? esc(label) + " · Tarifler" : n} <span class="muted" id="count"></span></h2><input class="search" type="search" aria-label="Tarif, malzeme veya tarif sahibi ara" placeholder="Tarif, malzeme veya tarif sahibi ara" oninput="query=lower(this.value);cards()"></div><div class="tags row" id="filters"></div><div id="cards" class="grid"></div>`;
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
// Food data per 100 g: name, kcal, protein, fat, carbohydrate, source.
const nutrientTable = {
  1: [
    "Böreklik yufka",
    242,
    6.84,
    0.88,
    50.11,
    "https://turkomp.tarimorman.gov.tr/food-yufka-boreklik-cig-690",
  ],
  2: [
    "Nar ekşisi",
    308,
    0,
    0,
    77,
    "https://turkomp.tarimorman.gov.tr/food-nar-eksisi-hatay-532",
  ],
  3: [
    "Peynirli ravioli",
    200,
    9,
    2.2,
    36,
    "https://dilaragoze.com/besin/peynirli-ravioli/",
  ],
  4: ["Risoni (kuru makarna eşdeğeri)", 371, 13.04, 1.51, 74.67, 168927],
  1001: ["Tereyağı", 717, 0.85, 81.11, 0.06, 173410],
  1009: ["Cheddar peyniri", 403, 22.87, 33.31, 3.37, 173414],
  1033: ["Parmesan", 392, 35.75, 25, 3.22, 170848],
  1053: ["Krema (%36 yağ)", 340, 2.84, 36.08, 2.84, 170859],
  1116: ["Tam yağlı yoğurt", 61, 3.47, 3.25, 4.66, 171284],
  1123: ["Yumurta", 143, 12.56, 9.51, 0.72, 171287],
  1125: ["Yumurta sarısı", 322, 15.86, 26.54, 3.59, 172184],
  2028: ["Toz kırmızı biber", 282, 14.14, 12.89, 53.99, 171329],
  2044: ["Fesleğen", 23, 3.15, 0.64, 2.65, 172232],
  2046: ["Hardal", 60, 3.74, 3.34, 5.83, 172234],
  2054: ["Kapari", 23, 2.36, 0.86, 4.89, 172238],
  4053: ["Zeytinyağı", 884, 0, 100, 0, 171413],
  4584: ["Ayçiçek yağı", 884, 0, 100, 0, 172338],
  5062: ["Tavuk göğsü (çiğ)", 120, 22.5, 2.62, 0, 171077],
  5096: ["Tavuk but (kemiksiz, derisiz, çiğ)", 121, 19.66, 4.12, 0, 173627],
  6168: ["Acı sos", 11, 0.51, 0.37, 1.75, 174527],
  6194: ["Tavuk suyu", 6, 0.64, 0.21, 0.44, 174536],
  9003: ["Elma", 52, 0.26, 0.17, 13.81, 171688],
  9152: ["Limon suyu", 22, 0.35, 0.24, 6.9, 167747],
  9286: ["Nar taneleri", 83, 1.67, 1.17, 18.7, 169134],
  11109: ["Lahana", 25, 1.28, 0.1, 5.8, 169975],
  11124: ["Havuç", 41, 0.93, 0.24, 9.58, 170393],
  11172: ["Süzülmüş mısır", 67, 2.29, 1.22, 14.34, 169214],
  11206: ["Salatalık", 10, 0.59, 0.16, 2.16, 169225],
  11215: ["Sarımsak", 149, 6.36, 0.5, 33.06, 169230],
  11216: ["Zencefil", 80, 1.82, 0.75, 17.77, 169231],
  11260: ["Mantar", 22, 3.09, 0.34, 3.26, 169251],
  11282: ["Soğan", 40, 1.1, 0.1, 9.34, 170000],
  11291: ["Taze soğan", 32, 1.83, 0.19, 7.34, 170005],
  11333: ["Yeşil biber", 20, 0.86, 0.17, 4.64, 170427],
  11352: ["Patates", 77, 2.05, 0.09, 17.49, 170026],
  11529: ["Domates", 18, 0.88, 0.2, 3.89, 170457],
  11546: ["Domates salçası", 82, 4.32, 0.47, 18.91, 170459],
  11677: ["Arpacık soğan", 72, 2.5, 0.1, 16.8, 170499],
  11821: ["Kapya biber", 26, 0.99, 0.3, 6.03, 170108],
  11959: ["Roka", 25, 2.58, 0.66, 3.65, 169387],
  12023: ["Susam", 573, 17.73, 49.67, 23.45, 170150],
  12155: ["Ceviz", 654, 15.23, 65.21, 13.71, 170187],
  15119: ["Ton balığı (yağda, süzülmüş)", 198, 29.13, 8.21, 0, 173708],
  15121: ["Ton balığı (suda, süzülmüş)", 86, 19.44, 0.96, 0, 173709],
  16123: ["Soya sosu", 53, 8.14, 0.57, 4.93, 174277],
  19296: ["Bal", 304, 0.3, 0, 82.4, 169640],
  19335: ["Şeker", 387, 0, 0, 99.98, 169655],
  20081: ["Un", 364, 10.33, 0.98, 76.31, 168894],
  168927: ["Makarna (kuru)", 371, 13.04, 1.51, 74.67, 168927],
  169731: ["Yumurtalı noodle (kuru)", 384, 14.16, 4.44, 71.27, 169731],
  170110: ["Pişmiş kırmızı biber", 28, 0.92, 0.2, 6.7, 170110],
  170857: ["Krema (%19 yağ)", 195, 2.96, 19.1, 3.66, 170857],
  171060: ["Tavuk ciğeri (çiğ)", 119, 16.92, 4.83, 0.73, 171060],
  171186: ["Sriracha", 93, 1.93, 0.93, 19.16, 171186],
  171265: ["Tam yağlı süt", 61, 3.15, 3.25, 4.8, 171265],
  171563: ["Tavuk bulyon", 198, 14.6, 4.7, 23.5, 171563],
  171796: ["Dana kıyma (%15 yağlı, çiğ)", 215, 18.59, 15, 0, 171796],
  172239: ["Kuru nane", 285, 19.93, 6.03, 52.04, 172239],
  173954: ["Vişne", 50, 1, 0.3, 12.18, 173954],
  174354: ["Kuzu böbreği (çiğ)", 97, 15.74, 2.95, 0.82, 174354],
  175142: ["Levrek (çiğ fileto)", 97, 18.43, 2, 0, 175142],
};
// Ingredient fingerprint -> servings and food weights in grams.
const profiles = {
  701583294: {
    method:
      "Risoni için kuru makarnanın besin değerlerini kullandık. Sosu %19 yağlı krema, tereyağı ve parmesanla hesapladık.",
    servings: 4,
    items: [
      [4, 165],
      [1001, 14],
      [170857, 200],
      [1033, 35],
    ],
  },
  733113244: {
    method:
      "Kuzu böbreğinin çiğ ağırlığını kullandık. Arpacık soğan, sarımsak ve biberlerle birlikte iki tür yağı da hesaba kattık.",
    servings: 3,
    items: [
      [174354, 500],
      [11677, 140],
      [11215, 10],
      [11821, 100],
      [11333, 50],
      [4053, 27],
      [1001, 9],
    ],
  },
  1096192158: {
    method:
      "Domates ve salçanın yanında çorbayı koyulaştıran un, tereyağı, tam yağlı süt ve %19 yağlı kremayı hesaba kattık.",
    servings: 6,
    items: [
      [11529, 615],
      [20081, 16],
      [1001, 25],
      [11546, 16],
      [171563, 10],
      [171265, 206],
      [170857, 100],
      [19335, 2],
    ],
  },
  1282297174: {
    method:
      "Ravioliyi peynir dolgulu kabul ettik. Ceviz, tereyağı ve kırmızı biberi ayrıca hesapladık. Farklı bir iç harç sonucu değiştirebilir.",
    servings: 2,
    items: [
      [3, 300],
      [1001, 30],
      [12155, 30],
      [2028, 1],
    ],
  },
  1392081258: {
    method:
      "Peynirli raviolinin üzerine domates, taze fesleğen, sarımsak, zeytinyağı ve tereyağıyla hazırlanan sosun değerlerini ekledik.",
    servings: 2,
    items: [
      [3, 300],
      [11529, 300],
      [4053, 14],
      [11215, 6],
      [2044, 6],
      [1001, 5],
    ],
  },
  1494413355: {
    method:
      "Levrek için çiğ fileto ağırlığını kullandık. Mühürleme yağını ve limonlu krema sosundaki tereyağını da hesaba kattık.",
    servings: 2,
    items: [
      [175142, 350],
      [4053, 14],
      [1001, 15],
      [11215, 6],
      [170857, 100],
      [9152, 20],
    ],
  },
  1727506741: {
    method:
      "Meyve seçeneği olarak elmayı kullandık. Ceviz ve nar tanelerinin yanı sıra nar ekşili, ballı ve hardallı sosu da ekledik.",
    servings: 2,
    items: [
      [11959, 100],
      [9286, 80],
      [11172, 60],
      [9003, 90],
      [12155, 25],
      [4053, 20],
      [2, 15],
      [9152, 20],
      [19296, 7],
      [2046, 5],
    ],
  },
  2276887176: {
    method:
      "Böreklik yufkayı ve çiğ tavuk göğsünü ayrı hesapladık. Sebzeleri, cheddar peynirini ve beşamel için kullanılan süt, un ve tereyağını da ekledik.",
    servings: 4,
    items: [
      [1, 200],
      [5062, 400],
      [11260, 150],
      [11282, 110],
      [11215, 6],
      [11821, 100],
      [11333, 50],
      [11172, 80],
      [11546, 16],
      [1009, 100],
      [20081, 12],
      [171265, 412],
      [1001, 14],
    ],
  },
  2341146825: {
    method:
      "Patatesi fırına girmeden önceki ağırlığıyla hesapladık. Zeytinyağı, sarımsak ve parmesan da toplama dahil.",
    servings: 3,
    items: [
      [11352, 500],
      [4053, 27],
      [11215, 6],
      [1033, 35],
    ],
  },
  2502830427: {
    method:
      "Tavuk ciğerini çiğ ağırlığıyla hesapladık. Sebzelerle birlikte fırın tepsisine eklenen tereyağı ve zeytinyağını da topladık.",
    servings: 6,
    items: [
      [171060, 1000],
      [11677, 160],
      [11215, 10],
      [11821, 100],
      [11333, 50],
      [4053, 34],
      [1001, 14],
    ],
  },
  2704483403: {
    method:
      "Tavuğun kemiksiz ve derisiz kısmını, yumurtalı noodle’ın kuru ağırlığını kullandık. Tavuk suyu, sebzeler, susam ve sos da toplama dahil.",
    servings: 1,
    items: [
      [5096, 120],
      [169731, 75],
      [6194, 300],
      [11216, 5],
      [11215, 5],
      [11291, 20],
      [11109, 40],
      [11124, 40],
      [11260, 50],
      [16123, 30],
      [1001, 2.5],
      [12023, 5],
      [19335, 2],
    ],
  },
  2912978434: {
    method:
      "Mayonezin yağını hesaplarken ayçiçek yağını esas aldık. Yumurta sarısını, sarımsağı, hardalı, limon suyunu ve Sriracha’yı ayrıca ekledik.",
    servings: 16,
    items: [
      [1125, 17],
      [11215, 6],
      [2046, 10],
      [9152, 10],
      [171186, 15],
      [4584, 184],
    ],
  },
  3655569386: {
    method:
      "Kıymayı çiğ ve %15 yağlı kabul ettik. Kuru makarnaya kıymalı sosun yanı sıra ceviz ve sarımsaklı yoğurdu ekledik.",
    servings: 4,
    items: [
      [171796, 275],
      [168927, 320],
      [1116, 200],
      [11215, 6],
      [11282, 110],
      [11124, 50],
      [12155, 45],
      [11546, 16],
      [11529, 200],
      [172239, 2],
      [4053, 27],
    ],
  },
  3902125067: {
    method:
      "Tavuk göğsünü çiğ ağırlığıyla hesapladık. Vişne, bal, soya sosu ve zeytinyağının tamamını sosa dahil ettik.",
    servings: 2,
    items: [
      [5062, 350],
      [173954, 150],
      [19296, 42],
      [16123, 56],
      [4053, 14],
    ],
  },
  4236759574: {
    method:
      "Ton balığının süzülmüş ağırlığını, makarnanın kuru ağırlığını kullandık. Yoğurtlu sosu, kapariyi ve diğer sosları da toplama ekledik.",
    servings: 2,
    items: [
      [15121, 125],
      [168927, 50],
      [1116, 80],
      [11206, 165],
      [170110, 80],
      [11172, 45],
      [2046, 8],
      [2054, 13],
      [16123, 5],
      [6168, 2.5],
    ],
  },
};
function signature(r) {
  let h = 2166136261;
  for (const c of JSON.stringify([r.title, r.ing]))
    h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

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
  return `<button type="button" ${paintCategory(x).replace("foodTone", k ? "foodTone active" : "foodTone") || 'class="' + (k ? "active" : "") + '"'} aria-pressed="${k}" onclick="cat=${esc(JSON.stringify(x))};cards()">${esc(x || "Tümü")}</button>`;
}
// Nutrient values and portion calculator
function nutrientLink(k) {
  let ref = nutrientTable[k][5];
  return typeof ref === "number"
    ? "https://fdc.nal.usda.gov/food-details/" + ref + "/nutrients"
    : ref;
}

const nutritionCache = new WeakMap();
function profileFor(recipe) {
  if (!nutritionCache.has(recipe))
    nutritionCache.set(recipe, profiles[signature({ ing: recipe.ing })]);
  return nutritionCache.get(recipe);
}
function calorieButton(recipe) {
  return profileFor(recipe)
    ? btn("Kalorilerini Gör", `nutrition(${recipe.id})`, "calBtn")
    : "";
}
function nutrition(id) {
  const r = find(id);
  const profile = profileFor(r);
  if (!profile) return;
  const { items, servings } = profile;
  const portions = Number(r.serv) || servings;

  modal(`<div class="nutrition"><small>Kalori ve besin değerleri</small><h2>${esc(r.title)}</h2>

 <div class="stats" id="stats" aria-live="polite"></div>
 <div class="row portions"><label>Tarif kaç porsiyon?<input id="serves" type="number" step="1" min="1" value="${esc(portions)}"></label><label>Yediğim porsiyon<input id="eaten" type="number" step="0.5" min="0" value="1"></label></div>
 <table class="breakdown">
   <caption>Malzeme başına kalori <small>kcal</small></caption>
   <thead><tr><th scope="col">Malzeme</th><th scope="col">Tarifte</th><th scope="col">Yediğim</th></tr></thead>
   <tbody id="calorieRows"></tbody>
   <tfoot><tr><th scope="row">Toplam</th><td id="fullEnergy"></td><td id="myEnergy"></td></tr></tfoot>
 </table>

 <details id="sourcePanel"><summary>Hesap yöntemi ve kaynaklar</summary><p>${esc(profile.method)}</p><p class="muted" id="portionMethod"></p><div id="sources"></div></details>
 ${btn("Tarife dön", "show(" + id + ")", "plain")}</div>`);
  const totals = calculateNutrition(items);
  const update = () => recalc(totals);
  $("serves").oninput = update;
  $("eaten").oninput = update;
  $("sourcePanel").ontoggle = () => renderSources(items);
  update();
}

const energyFormat = new Intl.NumberFormat("tr-TR", {
  maximumFractionDigits: 1,
});
const portionFormat = new Intl.NumberFormat("tr-TR", {
  maximumFractionDigits: 2,
});
const totalFormat = new Intl.NumberFormat("tr-TR", {
  maximumFractionDigits: 0,
});

function sourceName(key) {
  const ref = nutrientTable[key][5];
  if (typeof ref === "number") return "USDA FoodData Central";
  if (ref.includes("turkomp.tarimorman.gov.tr")) return "TürKomp";
  return "Dyt. Dilara Göze";
}

function renderSources(items) {
  if (!$("sourcePanel").open || $("sources").hasChildNodes()) return;
  const groups = new Map();
  for (const key of new Set(items.map(([key]) => key))) {
    const name = sourceName(key);
    if (!groups.has(name)) groups.set(name, []);
    groups
      .get(name)
      .push(
        `<a target="_blank" rel="noreferrer" href="${nutrientLink(key)}">${esc(nutrientTable[key][0])} ↗</a>`,
      );
  }
  $("sources").innerHTML = Array.from(
    groups,
    ([name, links]) =>
      `<section><strong>${esc(name)}</strong><div>${links.join(" · ")}</div></section>`,
  ).join("");
}

function calculateNutrition(items) {
  // The four nutrient columns are kcal, protein, fat and carbohydrate per 100 g.
  const sums = [0, 0, 0, 0];
  const rows = items.map(([key, grams]) => {
    const food = nutrientTable[key];
    if (!food || !Number.isFinite(grams) || grams < 0) return null;
    const factor = grams / 100;
    for (let i = 0; i < sums.length; i++) sums[i] += food[i + 1] * factor;
    return { name: food[0], grams, kcal: food[1] * factor };
  });
  return { sums, rows };
}

function renderBreakdown(rows, share, total) {
  const table = $("calorieRows");
  while (table.rows.length > rows.length) table.deleteRow(-1);
  const set = (cell, value) => {
    if (cell.textContent !== value) cell.textContent = value;
  };
  rows.forEach((item, index) => {
    const row = table.rows[index] || table.insertRow();
    if (!row.cells.length) {
      row.innerHTML = '<th scope="row"></th><td></td><td></td>';
    }
    const [label, full, mine] = row.cells;
    set(
      label,
      item
        ? `${item.name} · ${portionFormat.format(item.grams)} g`
        : "Malzeme veya gram eksik",
    );
    set(full, item ? energyFormat.format(item.kcal) : "—");
    set(mine, item && share ? energyFormat.format(item.kcal * share) : "—");
  });
  set($("fullEnergy"), total == null ? "—" : totalFormat.format(total));
  set(
    $("myEnergy"),
    total == null || !share ? "—" : totalFormat.format(total * share),
  );
}

function renderSummary(sums, eaten, share) {
  const val = (index) =>
    (index ? energyFormat : totalFormat).format(sums[index] * share);
  $("stats").innerHTML =
    `<div class="energy"><small>Tahmini · ${portionFormat.format(eaten)} porsiyon</small><div><strong>${val(0)}</strong> kcal</div></div><div class="macros">${["Protein", "Yağ", "Karbonhidrat"].map((txt, i) => `<div>${txt}<b>${val(i + 1)} g</b></div>`).join("")}</div><div class="overall">Tarifin tamamı · ${totalFormat.format(sums[0])} kcal</div>`;
}

function recalc({ rows, sums }) {
  const n = $("serves").valueAsNumber;
  const eaten = $("eaten").valueAsNumber;
  const share = Number.isInteger(n) && n > 0 && eaten > 0 ? eaten / n : 0;
  $("portionMethod").textContent = share
    ? `Her malzemenin 100 g değerini kullanılan miktara göre hesapladık. Kalori, protein, yağ ve karbonhidrat toplamlarını ${n} porsiyona böldük. Seçtiğin ${portionFormat.format(eaten)} porsiyon yaklaşık ${totalFormat.format(sums[0] * share)} kcal.`
    : "";
  renderBreakdown(rows, share, sums[0]);
  if (!share) {
    $("stats").textContent = "Porsiyon sayısını kontrol et.";
    return;
  }
  renderSummary(sums, eaten, share);
}

function ownerName(recipe) {
  return recipe.author?.trim() || "Malikcan Sağlık";
}
function byline(recipe) {
  return `<a class="byline" href="${esc(authorLink(recipe))}"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2" stroke-linecap="round"/></svg><span>Tarif sahibi <strong>${esc(ownerName(recipe))}</strong></span></a>`;
}

function cards() {
  const available = new Set(page === "Tariflerim" ? categories : []);
  const list = [];
  const term = query.trim();
  for (const recipe of recipes) {
    if (activeAuthor) {
      if (recipe.authorSlug !== activeAuthor) continue;
    } else if (page === "Favoriler" && !recipe.fav) continue;
    // Keep categories visible even when a search has no matches.
    available.add(recipe.cat);
    if (!term || searchable(recipe).includes(term)) list.push(recipe);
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
  $("count").textContent = visible.length;
  $("cards").innerHTML =
    visible.map(card).join("") ||
    `<div class="panel">${cat && !query && page === "Tariflerim" ? "Bu kategoride henüz tarif yok. " + btn("+ Tarif ekle", "edit()", "primary") : "Aradığınız tarif bulunamadı."}</div>`;
}
function pic(x) {
  return /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(x)
    ? `<img src="${x}" alt="">`
    : "";
}
function card(recipe) {
  const { id, cat, title, fav, ing, steps, photo } = recipe;
  return `<article${paintCategory(cat)}><div class="cardHeading">
    ${pic(photo)}
    <div class="row">
      <span class="tag grow">${esc(cat)}</span>
      <button id="star-${id}" class="plain" aria-label="${esc(title)} favorisi" aria-pressed="${fav}" onclick="react(${id},false)">${fav ? "★" : "☆"}</button>
    </div>
    <h3>${esc(title)}</h3></div>
    ${byline(recipe)}
    <span class="muted cardmeta">${ing.length} malzeme · ${steps.length} adım</span>
    <div class="foot row">
      ${calorieButton(recipe)}
      ${btn("Tarifi gör →", `show(${id})`)}
    </div>
  </article>`;
}

function recipeVideo(id) {
  if (id !== 12) return "";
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

function show(id) {
  const recipe = find(id);
  if (!recipe) return note("Tarif bulunamadı.");
  const { cat, serv, title, photo, fav, ing, steps } = recipe;
  const ingredients = ing.map(([name, quantity, unit]) => {
    const label = [quantity, unit, name].filter(Boolean).join(" ");
    return `<label><input type="checkbox"> ${esc(label)}</label>`;
  });
  modal(`
    <div id="detail-${id}"${paintCategory(cat)}>
      <small class="tag">${esc(cat)}${serv ? " · " + esc(serv) + " porsiyon" : ""}</small>
      <h2>${esc(title)}</h2>
      ${pic(photo)}
      ${byline(recipe)}
      <div class="row">
        ${calorieButton(recipe)}
        <button type="button" id="detailFavorite" aria-pressed="${fav}" onclick="react(${id})">${fav ? "★ Favoride" : "☆ Favori"}</button>
        ${btn("Düzenle", `edit(${id})`)}
        ${btn("Sil", `deleteRecipe(${id})`, "danger")}
      </div>
      ${recipeVideo(id)}
      <h3>Malzemeler</h3>${ingredients.join("")}
      <h3>Yapılışı</h3>
      <ol>${steps.map((step) => `<li>${esc(step)}</li>`).join("")}</ol>
    </div>`);
}

function deleteRecipe(id) {
  if (confirm(`“${find(id).title}” tarifi silinsin mi?`))
    sync("delete", { id });
}
function react(id, detail = true) {
  sync("react", { id }, page, detail ? id : 0);
}
function row([n = "", q = "", u = ""] = []) {
  return `<div class="item"><input type="text" aria-label="Malzeme" placeholder="Malzeme" value="${esc(n)}" required><input type="text" aria-label="Miktar" placeholder="Miktar" value="${esc(q)}"><input type="text" aria-label="Birim" placeholder="Birim" value="${esc(u)}"><div>${btn("×", "this.closest('.item').remove()", "plain")}</div></div>`;
}
const rows = () =>
  [...document.querySelectorAll("#items .item")].map((el) =>
    [...el.querySelectorAll("input")].map((i) => i.value.trim()),
  );
const upload = () =>
  field(
    "file",
    "Fotoğraf (en fazla 1 MB)",
    "",
    "file",
    'accept="image/jpeg,image/png,image/webp" onchange="readPhoto(this)"',
  ) +
  `<div id="preview">${pic(photo)}</div>` +
  btn("Fotoğrafı kaldır", `clearPhoto()`, "plain");
function clearPhoto() {
  photo = "";
  box.querySelector("input[type=file]").value = "";
  $("preview").replaceChildren();
}

function readPhoto(input) {
  const file = input.files[0];
  if (!file) return;
  if (
    file.size > 1000000 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  ) {
    input.value = "";
    return note("En fazla 1 MB boyutunda JPEG, PNG veya WebP fotoğraf seç.");
  }
  const submit = input.form.querySelector("button.primary");
  const reader = new FileReader();
  submit.disabled = true;
  input.disabled = true;
  reader.onload = () => {
    if (!input.isConnected || input.files[0] !== file) return;
    photo = reader.result;
    $("preview").innerHTML = pic(photo);
    $("warning").textContent = "";
  };
  reader.onerror = () => {
    if (input.isConnected) note("Fotoğraf okunamadı.");
  };
  reader.onloadend = () => {
    submit.disabled = false;
    input.disabled = false;
  };
  reader.readAsDataURL(file);
}

function updateAuthorChoices() {
  const input = box.querySelector("[name=author]");
  const choices = $("authorChoice");
  const key = authorKey(input.value);
  const matches = new Map();
  for (const recipe of recipes) {
    if (authorKey(ownerName(recipe)) === key)
      matches.set(recipe.authorSlug, recipe.title);
  }
  choices.replaceChildren();
  choices.parentElement.hidden = !matches.size;
  if (!matches.size) return;
  for (const [slug, title] of matches)
    choices.add(new Option(title + " · " + slug, slug));
  choices.add(new Option("Aynı isimde farklı bir kişi", "+"));
  const preferred = find(editing)?.authorSlug || activeAuthor;
  if (matches.has(preferred)) choices.value = preferred;
  else if (matches.size > 1) choices.selectedIndex = -1;
}

let editing;
function edit(id = 0) {
  editing = id;
  let r = find(id) || {};
  photo = r.photo || "";
  modal(
    "<h2>Tarif " +
      (id ? "düzenle" : "ekle") +
      "</h2>" +
      form(
        "saveRecipe",
        field("title", "Tarif adı", r.title, "text", "required") +
          field(
            "author",
            "Tarif sahibi",
            id ? ownerName(r) : "",
            "text",
            'required maxlength="80" list="authorNames" oninput="updateAuthorChoices()" placeholder="Adınız ve soyadınız"',
          ) +
          `<datalist id="authorNames">${[...new Set(recipes.map(ownerName))].map(name => `<option value="${esc(name)}"></option>`).join("")}</datalist><label hidden>Tarif sahibi · örnek tarif<select id="authorChoice" name="authorChoice"></select></label>` +
          `<div class="row">${field("cat", "Kategori", r.cat || cat, "text", 'required list="cats"')}${field("serv", "Porsiyon", r.serv, "number", 'min="1"')}</div><datalist id="cats">${[...new Set([...categories, ...recipes.map((x) => x.cat), "Kahvaltı", "Ara öğün", "Tatlı", "Ana yemek"])].map((x) => `<option>${esc(x)}</option>`).join("")}</datalist>${upload()}<h3>Malzemeler</h3><div id="items">${(r.ing || [[]]).map((x) => row(x)).join("")}</div>${btn("+ Malzeme", `$('items').insertAdjacentHTML('beforeend',row())`)}<label>Hazırlanış · her adım ayrı satırda<textarea required name="steps">${esc(r.steps?.join("\n"))}</textarea></label>`,
      ),
  );
  updateAuthorChoices();
}
function saveRecipe(d) {
  if (box.querySelector("input[type=file]").disabled)
    return note("Fotoğrafın yüklenmesini bekle.");
  const ingredients = rows();
  if (!ingredients.length) return note("En az bir malzeme ekle.");
  d.author = d.author.trim();
  if (!d.author) return note("Tarif sahibinin adını yaz.");
  if ($("authorChoice").options.length && !d.authorChoice)
    return note("Aynı isimde birden fazla kişi var. Tarif sahibini seç.");
  delete d.file;
  sync(
    "save",
    {
      id: editing,
      data: {
        ...d,
        photo,
        steps: d.steps
          .split("\n")
          .map((x) => x.trim())
          .filter(Boolean),
        ing: ingredients,
      },
    },
    "Tariflerim",
  );
}

sync();
