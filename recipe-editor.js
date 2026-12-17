let photo = "";

function row([n = "", q = "", u = ""] = []) {
  return `<div class="item"><input type="text" aria-label="Malzeme" placeholder="Malzeme" value="${esc(n)}" required><input type="text" aria-label="Miktar" placeholder="Miktar" value="${esc(q)}"><input type="text" aria-label="Birim" placeholder="Birim" value="${esc(u)}"><div><button type="button" class="plain removeIngredient" aria-label="Malzemeyi kaldır" onclick="this.closest('.item').remove()">×</button></div></div>`;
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
  const loaded = async () => {
    const optimized = await optimizePhoto(file, reader.result).catch(() => reader.result);
    if (!input.isConnected || input.files[0] !== file) return;
    photo = optimized;
    $("preview").innerHTML = pic(photo);
    $("warning").textContent = "";
  };
  reader.onerror = () => {
    if (input.isConnected) note("Fotoğraf okunamadı.");
  };
  function finish() {
    submit.disabled = false;
    input.disabled = false;
  };
  reader.onload = () => loaded().finally(finish);
  reader.addEventListener("error", finish);
  reader.onabort = finish;
  reader.readAsDataURL(file);
}

function updateAuthorChoices() {
  if (!viewer.admin) return;
  const input = box.querySelector("[name=author]");
  const choices = $("authorChoice");
  const key = authorKey(input.value);
  const previous = choices.value;
  const matches = new Map();
  for (const recipe of recipes) {
    if (authorKey(ownerName(recipe)) === key)
      matches.set(recipe.authorSlug, recipe.title);
  }
  for (const member of input.form.memberAuthors || []) {
    if (authorKey(member.name) === key && !matches.has(member.slug))
      matches.set(member.slug, "Üye");
  }
  choices.replaceChildren();
  choices.parentElement.hidden = !matches.size;
  if (!matches.size) return;
  for (const [slug, title] of matches)
    choices.add(new Option(title + " · " + slug, slug));
  choices.add(new Option("Aynı isimde farklı bir kişi", "+"));
  if (viewer.admin && authorKey(viewer.name) === key && !matches.has(viewer.slug)) {
    choices.add(new Option("Kendi hesabım · " + viewer.slug, viewer.slug), 0);
    matches.set(viewer.slug, viewer.name);
  }
  const preferred = find(editing)?.authorSlug || viewer.slug;
  if (matches.has(previous)) choices.value = previous;
  else if (matches.has(preferred)) choices.value = preferred;
  else if (matches.size > 1) choices.selectedIndex = -1;
}

let editing;
function recipeSteps(text, automatic) {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (!automatic) return lines;
  return lines.flatMap(line => line
    .split(/^\d{1,2}[.)]\s/u.test(line) ? /\s+(?=[•▪]|\d{1,2}[.)]\s)/u : /\s+(?=[•▪]|\d{1,2}\)\s)/u)
    .map(part => part.replace(/^(?:[-–—•▪*]\s*|\d{1,2}[.)]\s+)/u, ""))
    .flatMap(part => part.split(/(?<!\b(?:dk|sn|gr|kg|cm|ml|yakl|vb|vs)\.)(?<=[.!?])\s+(?=[\p{L}\d])/iu))
    .filter(Boolean));
}

function previewSteps() {
  const text = box.querySelector("[name=steps]").value;
  const steps = recipeSteps(text, $("autoSteps").checked);
  $("stepPreview").replaceChildren(...steps.map(step => {
    const item = document.createElement("li");
    item.textContent = step;
    return item;
  }));
  $("stepPreview").hidden = steps.length < 2;
}

function ingredientLine(line) {
  const text = line.trim().replace(/^(?:[-–—•▪*]\s*|\d+[.)]\s+)/u, "");
  const match = text.match(/^((?:\d+ )?\d+\/\d+|\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+)?|yarım|çeyrek|bir buçuk)(?:\s*(su bardağı|çay bardağı|yemek kaşığı|tatlı kaşığı|çay kaşığı|adet|tane|diş|dilim|paket|kutu|demet|tutam|kase|gram|gr|g|kg|ml|litre|l))?\s+(.+)$/iu);
  return match ? [match[3], match[1], match[2] || ""] : [text];
}

function importIngredients() {
  const input = $("ingredientText");
  const entries = input.value.split(/\r?\n/).map(ingredientLine).filter(([name]) => name);
  if (!entries.length) return;
  const existing = rows().filter(entry => entry.some(Boolean));
  $("items").innerHTML = [...existing, ...entries].map(row).join("");
  input.value = "";
  input.closest("details").open = false;
  box.querySelector("form").dataset.dirty = "true";
}

function draftKey(id, member) {
  return "recipe-draft:" + member + ":" + id;
}

function clearDraft(id, member) {
  try { sessionStorage.removeItem(draftKey(id, member)); } catch {}
}

function attachDraft(editor, id, revision) {
  const member = viewer.id;
  const key = draftKey(id, member);
  const hint = $("draftHint");
  const fields = editor.elements;
  let draft;
  try { draft = JSON.parse(sessionStorage.getItem(key)); } catch {}
  if (draft && draft.revision === revision) {
    $("restoreDraft").hidden = false;
    $("restoreDraft").onclick = () => {
      for (const name of ["title", "cat", "serv", "steps", "author"]) {
        if (name !== "author" || viewer.admin) fields.namedItem(name).value = draft[name];
      }
      $("items").innerHTML = draft.ing.map(row).join("");
      $("ingredientText").value = draft.bulk;
      $("ingredientText").closest("details").open = Boolean(draft.bulk);
      if (draft.bulk) for (const el of editor.querySelectorAll("#items input[required]")) el.required = false;
      $("autoSteps").checked = draft.auto;
      if (!id && draft.requestId) editor.dataset.requestId = draft.requestId;
      updateAuthorChoices();
      if (viewer.admin && draft.choice) $("authorChoice").value = draft.choice;
      previewSteps();
      editor.dataset.dirty = "true";
      $("restoreDraft").hidden = true;
      hint.textContent = "Taslak açıldı. Yeni fotoğraf varsa tekrar seç.";
    };
  }
  function remember() {
    if (!editor.isConnected || !box.open) return;
    const {title,cat,serv,steps,author,authorChoice} = Object.fromEntries(new FormData(editor));
    const data = { title, cat, serv, steps, author, choice: authorChoice, revision,
      requestId: editor.dataset.requestId, ing: rows(), bulk: $("ingredientText").value,
      auto: $("autoSteps").checked };
    try {
      sessionStorage.setItem(key, JSON.stringify(data));
      hint.textContent = "Metin taslağı bu sekmede saklandı. Fotoğraflar dahil değil.";
      $("restoreDraft").hidden = true;
    } catch { hint.textContent = "Taslak bu tarayıcıda saklanamadı."; }
  }
  let timer;
  editor.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(remember, 350);
  });
  editor.addEventListener("click", event => {
    if (event.target.closest(".removeIngredient, #bulkAdd, #addRow")) remember();
  });
  editor.flushDraft = () => { clearTimeout(timer); remember(); };
}

async function loadMemberAuthors(editor) {
  try {
    const { authors } = await requestRecipes("authors", {});
    if (!editor.isConnected) return;
    editor.memberAuthors = authors;
    const list = $("authorNames");
    const names = new Set([...list.options].map(option => option.value));
    for (const {name} of authors) {
      if (!names.has(name)) list.append(new Option(name, name));
      names.add(name);
    }
    updateAuthorChoices();
  } catch {
    if (editor.isConnected) note("Üye listesi yüklenemedi. Tarif sahibini kaydetmeden önce kontrol et.");
  }
}

function edit(id = 0) {
  if (!viewer) return accountDialog();
  editing = id;
  let r = find(id) || {};
  photo = r.photo || "";
  modal(
    "<h2>Tarif " +
      (id ? "düzenle" : "ekle") +
      "</h2>" +
      form(
        "saveRecipe",
        `<button type="button" id="restoreDraft" hidden>Metin taslağını aç</button><small id="draftHint" class="muted"></small>` +
        field("title", "Tarif adı", r.title, "text", "required") +
          field(
            "author",
            "Tarif sahibi",
            id ? ownerName(r) : viewer.name,
            "text",
            !viewer.admin ? "readonly" : 'required maxlength="80" list="authorNames" oninput="updateAuthorChoices()" placeholder="Adınız ve soyadınız"',
          ) +
          `<datalist id="authorNames">${[...new Set(recipes.map(ownerName))].map(name => `<option value="${esc(name)}"></option>`).join("")}</datalist><label hidden>Tarif sahibi · örnek tarif<select id="authorChoice" name="authorChoice"></select></label>` +
          `<div class="row">${field("cat", "Kategori", r.cat || cat, "text", 'required list="cats"')}${field("serv", "Porsiyon", id ? (r.serv || profileFor(r)?.servings || "") : "1", "number", 'min="1"')}</div><datalist id="cats">${[...new Set([...categories, ...recipes.map((x) => x.cat), "Kahvaltı", "Ara öğün", "Tatlı", "Ana yemek"])].map((x) => `<option>${esc(x)}</option>`).join("")}</datalist>${upload()}<h3>Malzemeler</h3>
          <details><summary>Toplu malzeme ekle</summary>
          <label>Her satıra bir malzeme yaz<textarea id="ingredientText" placeholder="2 adet yumurta&#10;1 yemek kaşığı zeytinyağı"></textarea></label>
          <button type="button" id="bulkAdd" onclick="importIngredients()">Listeye ekle</button></details>
          <div id="items">${(r.ing || [[]]).map((x) => row(x)).join("")}</div><button type="button" id="addRow" onclick="$('items').insertAdjacentHTML('beforeend',row())">+ Malzeme</button><label>Hazırlanış<textarea required name="steps">${esc(r.steps?.join("\n"))}</textarea></label>
          <label><input id="autoSteps" type="checkbox" ${id ? "" : "checked"}> Cümleleri otomatik adımlara ayır</label>
          <ol id="stepPreview" hidden></ol>
          ${id && profileFor(r).missing?.length ? '<label><input type="checkbox" id="retryFood"> Kaydederken eksik besinleri tekrar hesapla</label>' : ""}
          <small>Gemini etkinse başlık, malzemeler ve hazırlanış metni yazım düzeltmesi ve besin tahmini için Google’a gönderilir.</small>`,
      ),
  );
  updateAuthorChoices();
  const editor = box.querySelector("form");
  if (!id) editor.dataset.requestId = crypto.randomUUID();
  attachDraft(editor, id, r.revision);
  if (viewer.admin) loadMemberAuthors(editor);
  previewSteps();
  editor.oninput = event => {
    editor.dataset.dirty = "true";
    if (event.target.id === "ingredientText") {
      for (const name of editor.querySelectorAll("#items .item > input:first-child"))
        name.required = !event.target.value.trim();
    }
    if (event.target.name === "steps" || event.target.id === "autoSteps") previewSteps();
  };
  editor.addEventListener("click", event => {
    if (event.target.closest("button.plain, #addRow")) editor.dataset.dirty = "true";
  });
}
function saveRecipe(d) {
  if (box.querySelector("input[type=file]").disabled)
    return note("Fotoğrafın yüklenmesini bekle.");
  if ($("ingredientText").value.trim()) importIngredients();
  const steps = recipeSteps(d.steps, $("autoSteps").checked);
  const ingredients = rows();
  if (!d.title.trim() || !d.cat.trim() || !steps.length) return note("Tarif adı, kategori ve hazırlama adımlarını doldur.");
  if (ingredients.some(row => !row[0])) return note("Boş malzeme satırını doldur veya kaldır.");
  if (!ingredients.length) return note("En az bir malzeme ekle.");
  d.author = d.author.trim();
  if (!d.author) return note("Tarif sahibinin adını yaz.");
  if ($("authorChoice").options.length && !d.authorChoice)
    return note("Aynı isimde birden fazla kişi var. Tarif sahibini seç.");
  if (!editing && d.author === viewer.name && !d.authorChoice) d.authorChoice = viewer.slug;
  delete d.file;
  box.querySelector("form").flushDraft();
  sync(
    "save",
    {
      id: editing,
      requestId: box.querySelector("form").dataset.requestId,
      revision: find(editing)?.revision,
      data: {
        ...d,
        photo: photo.startsWith("/photo/") ? "" : photo,
        keepPhoto: photo.startsWith("/photo/"),
        steps,
        retry: $("retryFood")?.checked === true,
        autoSteps: $("autoSteps").checked,
        ing: ingredients,
      },
    },
    editing ? page : page === "Tariflerim" ? "Tariflerim" : "Tüm Tarifler",
  );
}
