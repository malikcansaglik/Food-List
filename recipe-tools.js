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
      section.innerHTML = `<strong>${esc(item.title)}</strong><p>${esc(item.name)}</p>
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

function scaledQuantity(quantity, unit, ratio) {
  if (!quantity) return unit;
  const [value, measure] = splitMeasure(quantity, unit);
  const amounts = value.split(/\s*(?:–|-| ila )\s*/).map(part => parseAmount(part) * ratio);
  if (!amounts.every(Number.isFinite))
    return [quantity, unit, ratio === 1 ? "" : "(orijinal)"].filter(Boolean).join(" ");
  let label = measure;
  if (foodKey(label) === "yemek kasigi" && amounts.every(n => n < 1 && Number.isInteger(n * 3))) {
    label = "çay kaşığı";
    amounts.forEach((n, i) => amounts[i] = n * 3);
  }
  function display(n) {
    const fraction = {2:"⅙",3:"¼",4:"⅓",6:"½",8:"⅔",9:"¾",10:"⅚"}[Number(((n % 1)*12).toFixed(6))];
    if (fraction && !["ml","g","gr","gram"].includes(foodKey(label)))
      return (Math.floor(n) || "") + fraction;
    return n > 0 && n < 0.005 ? "<0,01" : portionFormat.format(n);
  }
  return [foodKey(quantity).startsWith("yaklasik ") ? "≈" : "", amounts.map(display).join("–"), label].filter(Boolean).join(" ");
}

function portionPanel(plan) {
  return `<div class="portionPicker">
    <strong>Kaç kişilik?</strong>
    <button type="button" id="less" aria-label="Porsiyonu azalt">−</button>
    <input aria-label="Kişi sayısı" type="number" required id="people" min="1" step="1" value="${plan.count}">
    <button type="button" id="more" aria-label="Porsiyonu artır">+</button>
  </div>
  <small class="muted">Orijinal tarif ${plan.base} kişilik. Değişiklikler yalnızca sana görünür.</small>
  <div class="portionButtons">
    ${viewer ? '<button type="button" id="savePortions">Ölçülerimi kaydet</button>' : ""}
    <button type="button" id="defaultPortions" class="plain">Tek kişiliğe dön</button>
  </div>
  <small id="portionStatus" role="status">${plan.saved ? "Bu tarayıcıda profiline kaydettiğin ölçüler kullanılıyor." : ""}</small>
  ${plan.profile ? `<details id="weights"><summary>Gramları ayarla</summary>
    <p class="muted">Seçilen kişi sayısı için tahmini toplam gramlar. Yaptığın değişiklikler kalori hesabına yansır.</p>
    ${plan.profile.items.map(([key], i) => `<label class="gramRow"><span>${esc(Array.isArray(key) ? key[0] : nutrientTable[key][0])}</span>
      <input type="number" step="any" min="0" required aria-label="${esc(Array.isArray(key) ? key[0] : nutrientTable[key][0])} gram"> g</label>`).join("")}
    <button type="button" class="plain" id="resetWeights">Gramları sıfırla</button>
  </details>` : ""}`;
}

function bindPortions(recipe, plan) {
  const people = $("people");
  const weights = [...box.querySelectorAll("#weights input")];
  const labels = box.querySelectorAll(".prepItems strong");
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
      const step = adjustText(recipe.steps[i]);
      if (line.textContent !== step) line.textContent = step;
    });
    recipe.ing.forEach(([name, quantity, unit], i) => {
      if (lastCount !== plan.count && /\d|yarım/i.test(name)) labels[i].previousElementSibling.textContent = adjustText(name);
      const map = plan.profile?.ingredientIndexes;
      const index = map ? map[i] : i;
      const standard = scaledQuantity(quantity, unit, ratio);
      const amount = parseAmount(quantity) * ratio;
      const useGrams = /^(paket|kutu|adet)$/i.test(unit) && amount < 1 && ![0.25, 0.5, 0.75].includes(amount);
      if (Array.isArray(index)) {
        labels[i].textContent = index.map(j => {
          const [key, grams] = items[j];
          return nutrientTable[key][0] + " " + portionFormat.format(grams) + " g";
        }).join(" · ");
      } else if (items[index] && (!quantity || plan.grams.has(index) || useGrams)) {
        labels[i].textContent = "≈ " + portionFormat.format(items[index][1]) + " g";
      } else labels[i].textContent = standard;
    });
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
    ${plan.profile ? '<p id="energyTotal" role="status"></p><small id="adjusted" hidden>Özel gramlar etkin. ≈ işareti tahmini ölçüleri gösterir.</small>' : ""}
    <div class="prepTrack"><i id="prepBar"></i></div>
    <div class="prepHint"><small class="muted">Hazırladığın malzemeleri işaretle.</small>
      <button type="button" class="plain" id="resetPrep">Sıfırla</button></div>
    <div class="prepItems">${recipe.ing.map(([name]) =>
      `<label><input type="checkbox"><span>${esc(name)}</span>
      <strong></strong></label>`).join("")}</div>
    </section>`;
}

function bindIngredients(recipe) {
  const key = "prep:" + (viewer?.id ?? "guest") + ":" + recipe.id;
  const inputs = [...box.querySelectorAll(".prepItems input[type=checkbox]")];
  const version = signature({ ing: recipe.ing });
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.version === version)
      inputs.forEach((input, i) => input.checked = saved.checked.includes(i));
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
