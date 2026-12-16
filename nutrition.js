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

// Nutrient values and portion calculator
function nutrientLink(k) {
  let ref = nutrientTable[k][5];
  return typeof ref === "number"
    ? "https://fdc.nal.usda.gov/food-details/" + ref + "/nutrients"
    : ref;
}

const nutritionCache = new WeakMap();
const foodsByName = new Map(Object.entries(nutrientTable).map(
  ([key, row]) => [row[0].toLocaleLowerCase("tr-TR"), key],
));

function gramProfile(recipe) {
  const items = [];
  for (const [name, quantity, unit] of recipe.ing) {
    const key = foodsByName.get(lower(name.trim()));
    const grams = Number(quantity.replace(",", "."));
    if (!key || !/^(g|gr|gram)$/i.test(unit.trim()) ||
        !Number.isFinite(grams) || grams <= 0) return null;
    items.push([key, grams]);
  }
  return { items, servings: Number(recipe.serv) || 1,
    method: "Malzemeler tablodaki adlarla birebir eşleştirildi. Gram cinsinden miktarlar kullanıldı." };
}

function profileFor(recipe) {
  if (!nutritionCache.has(recipe))
    nutritionCache.set(recipe, profiles[signature({ ing: recipe.ing })] || gramProfile(recipe));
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
