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
    ingredientIndexes: [0, 1, 2, 3, null, 5, 6, 7],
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
    ingredientIndexes: [1, 2, null, 3],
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
    ingredientIndexes: [1, 2, 3, 4, null, 5],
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
    ingredientIndexes: [0, 1, 2, 3, 4, 5, 6, 7, 8, null, 9],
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
    ingredientIndexes: [0, null, 2, 1, 3],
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
    ingredientIndexes: [0, [3, 4, 5], 1, [6, 7, 8], [9, 10, 11, 12]],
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
    ingredientIndexes: [0, 1, 2, 3, 4, null, 5],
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
    ingredientIndexes: [0, 4, 5, 6, 7, 8, 9, 10],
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
    ingredientIndexes: [0, 1, 2, 3, null, 4],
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
function gramProfile(recipe) {
  const items = [];
  let estimated = false;
  for (const [i, row] of recipe.ing.entries()) {
    const local = localIngredient(row);
    if (local) {
      items.push(local);
      continue;
    }
    const estimate = recipe.estimates?.[i];
    if (!estimate) return null;
    const [grams, ...values] = estimate;
    const key = foodsByName.get(foodKey(row[0]));
    items.push([key || [row[0] + " (Gemini)", ...values], grams]);
    estimated = true;
  }
  if (!items.length) return null;
  return { items, servings: Number(recipe.serv) || 1, automatic: true, estimated,
    method: "Ev ölçüleri malzemeye göre yaklaşık grama çevrilir. Su bardağı 200 ml, yemek kaşığı 15 ml, tatlı kaşığı 10 ml, çay kaşığı 5 ml kabul edilir." };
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
function nutrition(id, plan) {
  const r = find(id);
  const profile = profileFor(r);
  if (!profile) return;
  plan ??= portionPlan(r);
  const items = portionItems(plan);
  const salmon = profile.automatic && items.some(([key], i) =>
    key === "175167" && foodKey(r.ing[i].join(" ")).endsWith("dilim"));
  const portions = plan.count;

  modal(`<div class="nutrition"><small>Kalori ve besin değerleri</small><h2>${esc(r.title)}</h2>

 <div class="stats" id="stats" aria-live="polite"></div>
 <div class="row portions"><label>Hazırlanan porsiyon<input id="serves" type="number" step="1" min="1" value="${esc(portions)}"></label><label>Yediğim porsiyon<input id="eaten" type="number" step="0.5" min="0" value="1"></label></div>
 ${profile.estimated ? "<p>Bazı gram veya besin değerleri Gemini tahminidir.</p>" : ""}
 ${salmon ? "<p>Tahmini hesapta 1 dilim somon 85 g kabul edildi.</p>" : ""}
 <button type="button" id="editGrams" class="plain">Gramları ayarla</button>
 <table class="breakdown">
   <caption>Malzeme başına kalori <small>kcal</small></caption>
   <thead><tr><th scope="col">Malzeme</th><th scope="col">Tarifte</th><th scope="col">Yediğim</th></tr></thead>
   <tbody id="calorieRows"></tbody>
   <tfoot><tr><th scope="row">Toplam</th><td id="fullEnergy"></td><td id="myEnergy"></td></tr></tfoot>
 </table>

 <details id="sourcePanel"><summary>Hesap yöntemi ve kaynaklar</summary><p>${esc(profile.method)}</p><p class="muted" id="portionMethod"></p><div id="sources"></div></details>
 <button type="button" class="plain" id="backRecipe">Tarife dön</button></div>`);
  const update = () => recalc(calculateNutrition(portionItems(plan)));
  $("serves").oninput = () => {
    const count = $("serves").valueAsNumber;
    if (Number.isSafeInteger(count) && count > 0) plan.count = count;
    update();
  };
  $("serves").onblur = () => { $("serves").value = plan.count; update(); };
  $("backRecipe").onclick = () => show(id, plan);
  $("editGrams").onclick = () => {
    show(id, plan);
    $("weights").open = true;
    $("weights").scrollIntoView({ block: "nearest" });
  };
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
    if (Array.isArray(key)) continue;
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
    const food = Array.isArray(key) ? key : nutrientTable[key];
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
