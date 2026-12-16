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

function ingredientList(recipe) {
  return `<section class="prep">
    <div class="prepHead"><h3>Malzemeler</h3>
      <span role="status" id="prepCount"></span></div>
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
  const inputs = [...box.querySelectorAll(".prepItems input")];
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
