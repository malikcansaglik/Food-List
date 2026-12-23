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

function portionPanel(plan) {
  return `<div class="portionPicker">
    <strong>Kaç kişilik?</strong>
    <button type="button" id="less" aria-label="Porsiyonu azalt">−</button>
    <input aria-label="Kişi sayısı" type="number" required id="people" min="1" step="1" value="${plan.count}">
    <button type="button" id="more" aria-label="Porsiyonu artır">+</button>
  </div>
  ${plan.profile ? '<button class="plain" type="button" id="toggleMeasures">Gramları göster</button>' : ""}`;
}

function portionSettings(plan) {
  return `<small class="muted">Orijinal tarif ${plan.base} kişilik. Ev ölçüleri yaklaşıktır. Değişiklikler yalnızca sana görünür.</small>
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

const ingredientCache = new WeakMap();
function displayIngredients(recipe) {
  if (!ingredientCache.has(recipe))
    ingredientCache.set(recipe, ingredientDisplayRows(recipe, profileFor(recipe)));
  return ingredientCache.get(recipe);
}

function bindPortions(recipe, plan, displayRows) {
  const people = $("people");
  const weights = [...box.querySelectorAll("#weights input")];
  const labels = box.querySelectorAll(".prepItems strong");
  const sourceRows = curatedSource(recipe)?.rows;
  const syncNutrition = plan.profile && bindNutrition(plan, change);
  const directions = box.querySelectorAll(".directions li span");
  let lastCount;
  let showGrams = false;
  function refresh(viewOnly = false) {
    if (!viewOnly && lastCount != null && plan.saved) {
      plan.saved = false;
      $("portionStatus").textContent = "Yeni ölçüler henüz kaydedilmedi.";
    }
    if (people.valueAsNumber !== plan.count) people.value = plan.count;
    $("less").disabled = plan.count <= 1;
    const ratio = plan.count / plan.base;
    const items = plan.profile ? portionItems(plan) : [];
    const adjustText = text => text.replace(
      /(?<![\d/.,–-])((?:\d+ )?\d+\/\d+|\d+(?:[.,]\d+)?|yarım) (adet|çay kaşığı|yemek kaşığı|ml)(?!\p{L})/giu,
      (match, amount, unit) => scaledQuantity(amount, unit, ratio) ?? scaledQuantity(amount, unit, ratio, undefined, undefined, true) ?? match,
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
    displayRows.forEach(({name, quantity, unit, index, grouped, shared, source}, i) => {
      if (lastCount !== plan.count && /\d|yarım/i.test(name)) labels[i].previousElementSibling.textContent = displayCase(adjustText(name));
      const item = index == null ? null : items[index];
      if (showGrams && item && !shared) {
        labels[i].textContent = portionFormat.format(item[1]) + " g";
        return;
      }
      // A curated row uses the same weight for display and nutrition.
      const custom = item && (grouped || !quantity || plan.grams.has(index) ||
        (sourceRows?.[source] != null && foodWeights[item[0]]));
      let amount = custom ? kitchenWeight(name, [item[1]], item[0]) : scaledQuantity(quantity, unit, ratio, name, item?.[0]);
      if (amount == null || isMassMeasure(amount)) amount = exact(name, custom
        ? portionFormat.format(item[1]) + " g" : scaledQuantity(quantity, unit, ratio, undefined, undefined, true));
      if (shared) {
        const common = shared.quantity || shared.unit ? scaledQuantity(shared.quantity, shared.unit, ratio) : "";
        const preciseCommon = shared.quantity || shared.unit ? scaledQuantity(shared.quantity, shared.unit, ratio, undefined, undefined, true) : "";
        const aggregate = shared.index == null ? null : items[shared.index];
        const combined = common || preciseCommon || (aggregate ? portionFormat.format(aggregate[1]) + " g" : "");
        if (combined) {
          if (amount || !common || isMassMeasure(combined)) {
            const fallback = exact("Ortak ölçü: " + shared.name, preciseCommon || combined);
            if (!amount) amount = fallback;
          } else amount = "Ortak ölçü: " + combined;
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
    const totals = calculateNutrition(items);
    syncNutrition(totals);
    const [kcal, ...macros] = totals.sums.map(value => value / plan.count);
    $("servingSummary").innerHTML = `<div><h3>Besin değerleri</h3><b>≈ ${totalFormat.format(kcal)} kcal</b></div>
      <small>1 porsiyon için tahmini${plan.profile.missing?.length ? " · kısmi hesap" : ""}</small>
      <dl>${["Protein", "Yağ", "Karbonhidrat"].map((label, i) =>
        `<div><dt>${label}</dt><dd>${energyFormat.format(macros[i])} g</dd></div>`).join("")}</dl>`;
    $("energyTotal").textContent = "≈ " + totalFormat.format(totals.sums[0]) + (plan.profile.missing?.length ? " kcal · kısmi hesap" : " kcal · toplam");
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
    $("toggleMeasures").onclick = event => {
      showGrams = !showGrams;
      event.currentTarget.textContent = showGrams ? "Ev ölçülerini göster" : "Gramları göster";
      refresh(true);
    };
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

function ingredientList(recipe, plan, rows) {
  return `<section class="prep">
    <div class="prepHead"><h3>Malzemeler</h3>
      <span role="status" id="prepCount"></span></div>
    <div class="measureBar">${portionPanel(plan)}</div>
    ${incompleteNote(recipe)}
    <details id="exactMeasures" hidden><summary>Diğer ölçüler</summary><ul></ul></details>
    <div class="prepTrack"><i id="prepBar"></i></div>
    <div class="prepHint"><small class="muted">Hazırladığın malzemeleri işaretle.</small>
      <button type="button" class="plain" id="resetPrep">Sıfırla</button></div>
    <div class="prepItems">${rows.map(({name}) =>
      `<label><input type="checkbox"><span>${esc(displayCase(name))}</span>
      <strong></strong></label>`).join("")}</div>
    ${plan.profile ? '<p id="energyTotal" role="status"></p><small id="adjusted" hidden>Özel ölçülerin etkin.</small>' : ""}
    ${portionSettings(plan)}
    </section>`;
}

function bindIngredients(recipe, rows) {
  const key = "prep:" + (viewer?.id ?? "guest") + ":" + recipe.id;
  const inputs = [...box.querySelectorAll(".prepItems input[type=checkbox]")];
  const originalVersion = signature({ ing: recipe.ing });
  const version = rows.length === recipe.ing.length && rows.every(row => !row.grouped)
    ? originalVersion : "split:" + signature({ ing: rows.map(row => [row.source, row.name]) });
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.version === version || saved?.version === originalVersion) {
      const checked = new Set(saved.checked);
      inputs.forEach((input, i) => {
        input.checked = checked.has(saved.version === version ? i : rows[i].source);
      });
    }
  } catch {}

  function update(save) {
    const checked = inputs.flatMap((input, i) => input.checked ? [i] : []);
    const count = checked.length;
    $("prepCount").textContent = count === inputs.length ? "Hepsi hazır" : count + " / " + inputs.length + " hazır";
    $("prepBar").style.width = 100 * count / (inputs.length || 1) + "%";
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
