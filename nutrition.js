// Nutrient values and portion calculator
function nutrientLink(k) {
  let ref = nutrientTable[k][5];
  return typeof ref === "number"
    ? "https://fdc.nal.usda.gov/food-details/" + ref + "/nutrients"
    : ref;
}

const nutritionCache = new WeakMap();
function profileFor(recipe) {
  if (!nutritionCache.has(recipe)) nutritionCache.set(recipe, nutritionPlan(recipe));
  return nutritionCache.get(recipe);
}

function incompleteNote(recipe) {
  const missing = profileFor(recipe).missing;
  if (!missing?.length) return "";
  const names = missing.map(i => esc(displayCase(recipe.ing[i][0]))).join(", ");
  return `<p class="missingFood">Hesaba katılmayanlar · ${names}. Miktar ve birimi kontrol et.</p>`;
}
function calorieButton(recipe) {
  const label = profileFor(recipe).missing?.length ? "Kısmi kalori hesabı" : "Kalorileri gör";
  return `<button type="button" class="calBtn primary" aria-controls="nutrition" aria-expanded="false">${label}</button>`;
}

function nutritionPanel(r, {profile}) {
  const salmon = r.ing.some(row => foodsByName.get(foodKey(row[0])) === "175167" && foodKey(row.join(" ")).endsWith("dilim"));
  return `<section class="nutrition" id="nutrition" hidden>
 <h3>Kalori ve besin değerleri</h3>
 <div class="stats" id="stats" aria-live="polite"></div>
 <div class="row portions"><label>Hazırlanan porsiyon<input id="serves" type="number" step="1" min="1" value="1"></label><label>Yediğim porsiyon<input id="eaten" type="number" step="0.5" min="0" value="1"></label></div>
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
 </section>`;
}

// Both panels share the same portion plan and stay mounted when switching.
function bindNutrition(plan, change) {
  const toggle = box.querySelector(".calBtn");
  const label = toggle.textContent;
  const panel = $("nutrition");
  const serves = $("serves");
  const eaten = $("eaten");
  const partial = Boolean(plan.profile.missing?.length);
  let totals;
  function update() {
    if (!panel.hidden) recalc(totals, partial);
  }
  function display(open) {
    panel.hidden = !open;
    $("method").hidden = open;
    toggle.textContent = open ? "Yapılışa dön" : label;
    toggle.setAttribute("aria-expanded", String(open));
    const jump = box.querySelector(".jump button:last-child");
    jump.textContent = open ? "Besin değerleri ↓" : "Yapılışı ↓";
    jump.onclick = () => (open ? panel : $("method")).scrollIntoView();
    update();
  }
  toggle.onclick = () => display(panel.hidden);
  serves.oninput = () => {
    if (serves.validity.valid && Number.isSafeInteger(serves.valueAsNumber)) change(serves.valueAsNumber);
    else update();
  };
  serves.onblur = () => { serves.value = plan.count; update(); };
  $("editGrams").onclick = () => {
    display(false);
    $("weights").open = true;
    $("weights").querySelector("input").focus();
  };
  eaten.oninput = update;
  $("sourcePanel").ontoggle = event => {
    if (event.target.isConnected) renderSources(plan.profile.items);
  };
  return next => {
    totals = next;
    if (serves.valueAsNumber !== plan.count) serves.value = plan.count;
    update();
  };
}

const energyFormat = new Intl.NumberFormat("tr-TR", {
  maximumFractionDigits: 1,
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
        `<a target="_blank" rel="noreferrer" href="${nutrientLink(key)}">${esc(displayCase(nutrientTable[key][0]))} ↗</a>`,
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
        ? `${displayCase(item.name)} · ${portionFormat.format(item.grams)} g`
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

function renderSummary(sums, eaten, share, partial) {
  const val = (index) =>
    (index ? energyFormat : totalFormat).format(sums[index] * share);
  $("stats").innerHTML =
    `<div class="energy"><small>Tahmini · ${portionFormat.format(eaten)} porsiyon</small><div><strong>${val(0)}</strong> kcal</div></div><div class="macros">${["Protein", "Yağ", "Karbonhidrat"].map((txt, i) => `<div>${txt}<b>${val(i + 1)} g</b></div>`).join("")}</div><div class="overall">${partial ? "Hesaplanan malzemeler" : "Tarifin tamamı"} · ${totalFormat.format(sums[0])} kcal</div>`;
}

function recalc({ rows, sums }, partial) {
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
  renderSummary(sums, eaten, share, partial);
}
