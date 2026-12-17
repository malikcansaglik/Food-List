async function openTrash() {
  modal(accountBack() + '<h2>Çöp kutusu</h2><p id="trashLoading" role="status">Tarifler yükleniyor…</p>');
  const loading = $("trashLoading");
  try {
    const { items } = await requestRecipes("trash");
    if (!loading.isConnected) return;
    const info = viewer.admin ? "Tüm kullanıcıların sildiği tarifler" : "Hesabına ait silinen tarifler";
    loading.textContent = info + " 30 gün boyunca geri yüklenebilir.";
    if (!items.length) loading.textContent = "Çöp kutusu boş.";
    const date = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" });
    for (const item of items) {
      const section = document.createElement("section");
      section.className = "panel trashRow";
      section.innerHTML = `<strong>${esc(displayCase(item.title))}</strong><p>${esc(item.name)}</p>
        <p>Son gün · ${date.format(item.expires * 1000)}</p>
        <button class="primary" type="button">Geri yükle</button>`;
      section.querySelector("button").onclick = () =>
        sync("restore", { id: item.id, token: item.token }, "Tüm Tarifler");
      box.insertBefore(section, $("warning"));
    }
  } catch (error) {
    if (loading.isConnected) {
      loading.textContent = "Çöp kutusu yüklenemedi.";
      note(error.message);
    }
  }
}

async function optimizePhoto(file, original) {
  if (file.size < 120000 || !window.createImageBitmap) return original;
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const ratio = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const encoded = canvas.toDataURL("image/webp", 0.88);
    return encoded.startsWith("data:image/webp;") && encoded.length < original.length
      ? encoded : original;
  } finally {
    bitmap.close();
  }
}

// Keep the original quantities intact. Overrides are grams per person.
function portionKey(recipe) {
  return "portion:" + viewer.id + ":" + recipe.id;
}

function savePortions(recipe, plan) {
  if (!viewer) return;
  try {
    localStorage.setItem(portionKey(recipe), JSON.stringify({
      revision: recipe.revision, count: plan.count, grams: [...plan.grams],
    }));
    plan.saved = true;
    $("portionStatus").textContent = "Ölçülerin bu tarayıcıda yalnızca senin profilin için kaydedildi.";
  } catch { note("Ölçüler kaydedilemedi."); }
}

function portionPlan(recipe) {
  const profile = profileFor(recipe);
  const plan = {
    base: Number(recipe.serv) || profile.servings || 1,
    count: 1, grams: new Map(), profile: profile.items.length ? profile : null,
  };
  if (!recipe.id || !viewer) return plan;
  try {
    const saved = JSON.parse(localStorage.getItem(portionKey(recipe)));
    if (saved && saved.revision === recipe.revision && Number.isSafeInteger(saved.count) && saved.count > 0) {
      plan.grams = new Map(saved.grams.filter(([i,g]) => Number.isInteger(i) && profile.items[i] && Number.isFinite(g) && g >= 0));
      plan.count = saved.count;
      plan.saved = true;
    }
  } catch {}
  return plan;
}

function portionItems(plan) {
  return plan.profile.items.map(([key, grams], i) =>
    [key, (plan.grams.get(i) ?? grams / plan.base) * plan.count]);
}

// Display estimates only. Keep nutrition and saved weights in grams.
const kitchenWeights = {
  1: {piece: 100}, 5062: {piece: 200}, 1009: {slice: 25},
  11352: {piece: 150}, 174354: {piece: 35}, 1033: {spoon: 5},
  171796: {cup: 200}, 168927: {cup: 100}, 12155: {piece: 5},
};
const kitchenAliases = new Map(Object.entries({
  yufka: 1, tavuk: 5062, "tavuk gogsu": 5062, misir: 11172,
  "kirmizi biber": 11821, salca: 11546, "kuzu bobregi": 174354,
  kiyma: 171796, makarna: 168927, cheddar: 1009,
}));

function kitchenNumber(n) {
  const whole = Math.floor(n);
  const part = n - whole;
  if (part < 0.001 && whole) return String(whole);
  if (part > 0.999) return String(whole + 1);
  const words = new Map([[1/6,"altıda bir"], [0.25,"çeyrek"], [1/3,"üçte bir"],
    [0.5,"yarım"], [2/3,"üçte iki"], [0.75,"dörtte üç"]]);
  for (const [fraction, word] of words) {
    if (Math.abs(part - fraction) < 0.001)
      return whole ? (fraction === 0.5 ? whole + " buçuk" : whole + " tam " + word) : word;
  }
  return n > 0 && n < 0.005 ? "0,01’den az" : portionFormat.format(n);
}

function kitchenRange(amounts, label) {
  let values = amounts;
  if (amounts.length === 2 && amounts[0] >= 1 && /^(adet|tane)$/.test(foodKey(label)))
    values = [Math.floor(amounts[0]), Math.ceil(amounts[1])];
  const numbers = [...new Set(values.map(kitchenNumber))];
  const joiner = values[1] - values[0] <= 1 ? " veya " : " ila ";
  return [numbers.join(joiner), label].filter(Boolean).join(" ");
}

function kitchenWeight(name, amounts, key) {
  const ingredient = foodKey(name).replace(/\s*\(.*$/, "");
  const id = kitchenAliases.get(ingredient) ?? foodsByName.get(ingredient) ?? key;
  const weights = kitchenWeights[id] ?? foodWeights[id] ?? {};
  const largest = Math.max(...amounts);
  if (!largest) return "0";
  const spoon = weights.spoon || weights.cup / 16 || weights.tsp * 3;
  const piece = weights.clove || weights.piece || weights.slice;
  let size = piece;
  let label = weights.clove ? "diş" : weights.piece ? "adet" : "dilim";
  if (!piece || (largest < piece / 5 && spoon)) {
    if (largest >= spoon * 6 && weights.cup) {
      size = weights.cup * 200 / 240;
      label = "su bardağı";
    } else if (largest < spoon * 0.7) {
      size = weights.tsp || spoon / 3;
      label = "çay kaşığı";
    } else {
      size = spoon;
      label = "yemek kaşığı";
    }
  }
  if (!size) return null;
  const values = amounts.map(g => {
    const n = g / size;
    if (n < 0.125) return n;
    const subdivisions = n >= 1.75 ? 2 : n < 0.2 ? 6 : 4;
    return Math.round(n * subdivisions) / subdivisions;
  });
  return kitchenRange(values, label);
}

function scaledQuantity(quantity, unit, ratio, name, key) {
  if (!quantity) return unit;
  const fractions = {"¼":"1/4", "½":"1/2", "¾":"3/4", "⅓":"1/3", "⅔":"2/3"};
  const input = quantity.replace(/^≈\s*/, "").replace(/[¼½¾⅓⅔]/g, part => " " + fractions[part]).trim();
  const [value, measure] = splitMeasure(input, unit);
  const amounts = value.split(/\s*(?:–|-| ila )\s*/).map(part => parseAmount(part) * ratio);
  if (!amounts.every(Number.isFinite))
    return [quantity, unit, ratio === 1 ? "" : "(orijinal)"].filter(Boolean).join(" ");
  const normalized = foodKey(measure);
  if (name && /^(g|gr\.?|gram|kg|kilogram)$/.test(normalized))
    return kitchenWeight(name, amounts.map(n => normalized.startsWith("k") ? n * 1000 : n), key);
  if (normalized === "yemek kasigi" && amounts.every(n => n < 1 && Number.isInteger(n * 3)))
    return kitchenRange(amounts.map(n => n * 3), "çay kaşığı");
  return kitchenRange(amounts, measure);
}

function portionPanel(plan) {
  return `<div class="portionPicker">
    <strong>Kaç kişilik?</strong>
    <button type="button" id="less" aria-label="Porsiyonu azalt">−</button>
    <input aria-label="Kişi sayısı" type="number" required id="people" min="1" step="1" value="${plan.count}">
    <button type="button" id="more" aria-label="Porsiyonu artır">+</button>
  </div>
  <small class="muted">Orijinal tarif ${plan.base} kişilik. Ev ölçüleri yaklaşıktır. Değişiklikler yalnızca sana görünür.</small>
  <div class="portionButtons">
    ${viewer ? '<button type="button" id="savePortions">Ölçülerimi kaydet</button>' : ""}
    <button type="button" id="defaultPortions" class="plain">Tek kişiliğe dön</button>
  </div>
  <small id="portionStatus" role="status">${plan.saved ? "Bu tarayıcıda profiline kaydettiğin ölçüler kullanılıyor." : ""}</small>
  ${plan.profile ? `<details id="weights"><summary>Gramları ayarla</summary>
    <p class="muted">Seçilen kişi sayısı için tahmini toplam gramlar. Yaptığın değişiklikler kalori hesabına yansır.</p>
    ${plan.profile.items.map(([key], i) => `<label class="gramRow"><span>${esc(displayCase(Array.isArray(key) ? key[0] : nutrientTable[key][0]))}</span>
      <input type="number" step="any" min="0" required aria-label="${esc(displayCase(Array.isArray(key) ? key[0] : nutrientTable[key][0]))} gram"> g</label>`).join("")}
    <button type="button" class="plain" id="resetWeights">Gramları sıfırla</button>
  </details>` : ""}`;
}

function bindPortions(recipe, plan) {
  const people = $("people");
  const weights = [...box.querySelectorAll("#weights input")];
  const labels = box.querySelectorAll(".prepItems strong");
  const displayRows = ingredientDisplayRows(recipe, plan.profile);
  const calories = box.querySelector(".calBtn");
  const directions = box.querySelectorAll(".directions li");
  let lastCount;
  function refresh() {
    if (lastCount != null && plan.saved) {
      plan.saved = false;
      $("portionStatus").textContent = "Yeni ölçüler henüz kaydedilmedi.";
    }
    if (people.valueAsNumber !== plan.count) people.value = plan.count;
    $("less").disabled = plan.count <= 1;
    const ratio = plan.count / plan.base;
    const items = plan.profile ? portionItems(plan) : [];
    const adjustText = text => text.replace(
      /(?<![\d/.,–-])((?:\d+ )?\d+\/\d+|\d+(?:[.,]\d+)?|yarım) (adet|çay kaşığı|yemek kaşığı|ml)(?!\p{L})/giu,
      (_, amount, unit) => scaledQuantity(amount, unit, ratio),
    );
    if (lastCount !== plan.count) directions.forEach((line, i) => {
      const step = displayCase(adjustText(recipe.steps[i]));
      if (line.textContent !== step) line.textContent = step;
    });
    const details = $("exactMeasures");
    const list = details.querySelector("ul");
    list.replaceChildren();
    function exact(name, amount) {
      const item = document.createElement("li");
      item.textContent = displayCase(name) + " · " + displayMeasure(amount);
      list.append(item);
      return "Diğer ölçülere bak";
    }
    displayRows.forEach(({name, quantity, unit, index, grouped, shared}, i) => {
      if (lastCount !== plan.count && /\d|yarım/i.test(name)) labels[i].previousElementSibling.textContent = displayCase(adjustText(name));
      const item = index == null ? null : items[index];
      const custom = item && (grouped || !quantity || plan.grams.has(index));
      let amount = custom ? kitchenWeight(name, [item[1]], item[0]) : scaledQuantity(quantity, unit, ratio, name, item?.[0]);
      if (custom && amount == null && grouped) amount = portionFormat.format(item[1]) + " g";
      if (amount == null) amount = exact(name, custom
        ? portionFormat.format(item[1]) + " g" : scaledQuantity(quantity, unit, ratio));
      if (shared) {
        const common = shared.quantity || shared.unit ? scaledQuantity(shared.quantity, shared.unit, ratio) : "";
        const aggregate = shared.index == null ? null : items[shared.index];
        const combined = common || (aggregate ? portionFormat.format(aggregate[1]) + " g" : "");
        if (combined) {
          if (amount) exact("Ortak ölçü: " + shared.name, combined);
          else amount = "Ortak ölçü: " + combined;
        }
      }
      labels[i].textContent = displayMeasure(amount || (grouped ? "Miktar belirtilmemiş" : ""));
    });
    details.hidden = !list.childElementCount;
    lastCount = plan.count;
    if (!plan.profile) return;
    weights.forEach((input, i) => input.value = Number(items[i][1].toFixed(4)));
    $("resetWeights").disabled = !plan.grams.size;
    $("adjusted").hidden = !plan.grams.size;
    $("energyTotal").textContent = "≈ " + totalFormat.format(calculateNutrition(items).sums[0]) + (plan.profile.missing?.length ? " kcal · kısmi hesap" : " kcal · toplam");
  }
  function change(n) {
    if (Number.isSafeInteger(n) && n > 0) {
      plan.count = n;
      refresh();
    }
  }
  if (viewer) $("savePortions").onclick = () => savePortions(recipe, plan);
  $("defaultPortions").onclick = () => {
    try { if (viewer) localStorage.removeItem(portionKey(recipe)); } catch { return note("Ölçüler silinemedi."); }
    plan.grams.clear();
    plan.saved = false;
    change(1);
    $("portionStatus").textContent = "Standart tek kişilik ölçülere dönüldü.";
  };
  people.oninput = () => change(people.valueAsNumber);
  people.onblur = () => { people.value = plan.count; };
  $("less").onclick = () => change(plan.count - 1);
  $("more").onclick = () => change(plan.count + 1);
  if (plan.profile) {
    calories.onclick = () => nutrition(recipe.id, plan);
    weights.forEach((input, i) => {
      input.onchange = () => {
        if (input.validity.valid) plan.grams.set(i, input.valueAsNumber / plan.count);
        refresh();
      };
    });
    $("resetWeights").onclick = () => { plan.grams.clear(); refresh(); };
  }
  refresh();
}

function ingredientList(recipe, plan) {
  return `<section class="prep">
    <div class="prepHead"><h3>Malzemeler</h3>
      <span role="status" id="prepCount"></span></div>
    ${portionPanel(plan)}
    ${incompleteNote(recipe)}
    <details id="exactMeasures" hidden><summary>Diğer ölçüler</summary><ul></ul></details>
    ${plan.profile ? '<p id="energyTotal" role="status"></p><small id="adjusted" hidden>Özel ölçülerin etkin.</small>' : ""}
    <div class="prepTrack"><i id="prepBar"></i></div>
    <div class="prepHint"><small class="muted">Hazırladığın malzemeleri işaretle.</small>
      <button type="button" class="plain" id="resetPrep">Sıfırla</button></div>
    <div class="prepItems">${ingredientDisplayRows(recipe, plan.profile).map(({name}) =>
      `<label><input type="checkbox"><span>${esc(displayCase(name))}</span>
      <strong></strong></label>`).join("")}</div>
    </section>`;
}

function bindIngredients(recipe) {
  const key = "prep:" + (viewer?.id ?? "guest") + ":" + recipe.id;
  const inputs = [...box.querySelectorAll(".prepItems input[type=checkbox]")];
  const originalVersion = signature({ ing: recipe.ing });
  const rows = ingredientDisplayRows(recipe, profileFor(recipe));
  const version = rows.length === recipe.ing.length && rows.every(row => !row.grouped)
    ? originalVersion : "split:" + signature({ ing: rows.map(row => [row.source, row.name]) });
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.version === version)
      inputs.forEach((input, i) => input.checked = saved.checked.includes(i));
    else if (saved?.version === originalVersion)
      inputs.forEach((input, i) => input.checked = saved.checked.includes(rows[i].source));
  } catch {}

  function update(save) {
    const checked = inputs.flatMap((input, i) => input.checked ? [i] : []);
    const count = checked.length;
    $("prepCount").textContent = count === inputs.length ? "Hepsi hazır" : count + " / " + inputs.length + " hazır";
    $("prepBar").style.width = 100 * count / inputs.length + "%";
    $("resetPrep").disabled = count === 0;
    if (!save) return;
    try {
      if (count) localStorage.setItem(key, JSON.stringify({ version, checked }));
      else localStorage.removeItem(key);
    } catch { note("İşaretler bu tarayıcıda saklanamadı."); }
  }
  box.querySelector(".prepItems").onchange = () => update(true);
  $("resetPrep").onclick = () => {
    inputs.forEach(input => input.checked = false);
    update(true);
  };
  update(false);
}
