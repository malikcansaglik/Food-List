const trashPrefix = "food-trash-";
function rememberDeletion(result) {
  const item = {
    title: find(result.deleted).title,
    id: result.deleted,
    token: result.token,
    expires: Date.now() + 30 * 86400000,
  };
  localStorage.setItem(trashPrefix + item.id, JSON.stringify(item));
}

function trashItems() {
  const items = [];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(trashPrefix)) continue;
    try {
      const item = JSON.parse(localStorage.getItem(key));
      if (item.expires > Date.now() && Number.isSafeInteger(item.id)) items.push(item);
      else localStorage.removeItem(key);
    } catch {
      localStorage.removeItem(key);
    }
  }
  return items.sort((a, b) => b.expires - a.expires);
}

function openTrash() {
  const items = trashItems();
  modal(`<h2>Çöp kutusu</h2>
    <p class="muted">Bu tarayıcıdan sildiğin tarifleri 30 gün içinde geri alabilirsin. Tarayıcı verilerini temizlersen geri alma bağlantıların kaybolur.</p>
    ${items.map(item => `<section class="panel">
      <strong>${esc(item.title)}</strong>
      <p>Son gün · ${new Date(item.expires).toLocaleDateString("tr-TR")}</p>
      ${btn("Geri yükle", "restoreRecipe(" + item.id + ")", "primary")}
    </section>`).join("") || "<p>Çöp kutusu boş.</p>"}`);
}

function restoreRecipe(id) {
  const item = trashItems().find(row => row.id === id);
  if (item) sync("restore", { id, token: item.token }, "Tariflerim");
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
