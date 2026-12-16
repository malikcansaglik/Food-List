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
function portionPlan(recipe) {
  const profile = profileFor(recipe);
  return {
    base: Number(recipe.serv) || profile?.servings || 1,
    count: 1, grams: new Map(), profile,
  };
}

function portionItems(plan) {
  return plan.profile.items.map(([key, grams], i) =>
    [key, (plan.grams.get(i) ?? grams / plan.base) * plan.count]);
}

function scaledQuantity(quantity, unit, ratio) {
  if (!quantity) return unit;
  const value = foodKey(quantity).replace(/^yaklasik /, "")
    .replaceAll("bir bucuk", "1.5").replaceAll("uc bucuk", "3.5")
    .replaceAll("yarim", "0.5").replaceAll("ceyrek", "0.25")
    .replace(/\biki\b/g, "2").replace(/\bdort\b/g, "4").replaceAll(",", ".");
  const parts = value.split(/\s*(?:–|-| ila )\s*/);
  const numbers = parts.map(part => {
    if (!/^(?:\d+ )?\d+\/\d+$|^\d+(?:\.\d+)?$/.test(part)) return NaN;
    return part.split(" ").reduce((sum, fraction) => {
      const [n, d = 1] = fraction.split("/");
      return sum + n / d;
    }, 0);
  });
  if (!numbers.every(Number.isFinite)) return [quantity, unit, ratio === 1 ? "" : "(orijinal)"].filter(Boolean).join(" ");
  const amount = numbers.map(n => portionFormat.format(n * ratio)).join("–");
  return [foodKey(quantity).startsWith("yaklasik ") ? "≈" : "", amount, unit].filter(Boolean).join(" ");
}

function portionPanel(plan) {
  return `<div class="portionPicker">
    <strong>Kaç kişilik?</strong>
    <button type="button" id="less" aria-label="Porsiyonu azalt">−</button>
    <input aria-label="Kişi sayısı" type="number" required id="people" min="1" step="1" value="${plan.count}">
    <button type="button" id="more" aria-label="Porsiyonu artır">+</button>
  </div>
  <small class="muted">Orijinal tarif ${plan.base} kişilik. Ayarlar yalnızca bu görünümde geçerli.</small>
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
  function refresh() {
    if (people.valueAsNumber !== plan.count) people.value = plan.count;
    $("less").disabled = plan.count <= 1;
    const ratio = plan.count / plan.base;
    const items = plan.profile ? portionItems(plan) : [];
    const adjustText = text => text.replace(
      /(?<![\d/.,–-])((?:\d+ )?\d+\/\d+|\d+(?:[.,]\d+)?|yarım) (adet|çay kaşığı|yemek kaşığı|ml)(?!\p{L})/giu,
      (_, amount, unit) => scaledQuantity(amount, unit, ratio),
    );
    box.querySelectorAll(".directions li").forEach((line, i) => {
      line.textContent = adjustText(recipe.steps[i]);
    });
    recipe.ing.forEach(([name, quantity, unit], i) => {
      labels[i].previousElementSibling.textContent = adjustText(name);
      const map = plan.profile?.ingredientIndexes;
      const index = map ? map[i] : i;
      const standard = scaledQuantity(quantity, unit, ratio);
      if (Array.isArray(index)) {
        labels[i].textContent = index.map(j => {
          const [key, grams] = items[j];
          return nutrientTable[key][0] + " " + portionFormat.format(grams) + " g";
        }).join(" · ");
      } else if (items[index] && (!quantity || plan.grams.has(index))) {
        labels[i].textContent = "≈ " + portionFormat.format(items[index][1]) + " g";
      } else labels[i].textContent = standard;
    });
    if (!plan.profile) return;
    weights.forEach((input, i) => input.value = Number(items[i][1].toFixed(4)));
    $("resetWeights").disabled = !plan.grams.size;
    $("adjusted").hidden = !plan.grams.size;
    $("energyTotal").textContent = "≈ " + totalFormat.format(calculateNutrition(items).sums[0]) + " kcal · toplam";
  }
  function change(n) {
    if (Number.isSafeInteger(n) && n > 0) {
      plan.count = n;
      refresh();
    }
  }
  people.oninput = () => change(people.valueAsNumber);
  people.onblur = refresh;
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
    ${plan.profile ? '<p id="energyTotal" role="status"></p><small id="adjusted" hidden>Özel gramlar etkin. ≈ işareti tahmini ölçüleri gösterir.</small>' : ""}
    <div class="prepTrack"><i id="prepBar"></i></div>
    <div class="prepHint"><small class="muted">Hazırladığın malzemeleri işaretle.</small>
      <button type="button" class="plain" id="resetPrep">Sıfırla</button></div>
    <div class="prepItems">${recipe.ing.map(([name, quantity, unit]) =>
      `<label><input type="checkbox"><span>${esc(name)}</span>
      <strong>${esc([quantity, unit].filter(Boolean).join(" "))}</strong></label>`).join("")}</div>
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
