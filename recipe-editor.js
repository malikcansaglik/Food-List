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
  `<div class="row"><button type="button" id="createDishImage" onclick="generatePhoto(this)">Gemini ile görsel üret</button>
    <button type="button" class="plain" id="undoDishImage" hidden>Öneriyi geri al</button>
    <button type="button" class="plain" id="removeDishImage" onclick="clearPhoto()">Fotoğrafı kaldır</button></div>
    <small>Görsel üretmek için tarif adı ve malzeme adları Google’a gönderilir. Görsel üretimi ücretli olabilir. Fotoğraf tarifi kaydettiğinde değişir.</small>`;
function photoInputs() {
  return { title: box.querySelector('[name="title"]').value.trim(),
    ingredients: rows().map(([name]) => name).filter(Boolean) };
}

async function generatePhoto(button) {
  const form = button.form;
  const file = form.querySelector("input[type=file]");
  if (file.disabled || form.querySelector("button.primary").disabled) return;
  if ($("ingredientText").value.trim()) importIngredients();
  const data = photoInputs();
  if (!data.title || !data.ingredients.length)
    return note("Önce tarif adını ve malzemeleri gir.");
  const undo = $("undoDishImage");
  const controls = [button, file, undo, $("removeDishImage"), form.querySelector("button.primary")];
  controls.forEach(el => el.disabled = true);
  $("warning").textContent = "";
  button.textContent = "Görsel hazırlanıyor…";
  try {
    const result = await requestRecipes("generatePhoto", {
      id: editing, revision: find(editing)?.revision, data,
    });
    if (!form.isConnected || !box.open) return;
    const image = new Image();
    image.src = result.photo;
    await image.decode();
    if (image.naturalWidth !== image.naturalHeight)
      throw Error("Görsel kare formatında gelmedi. Yeniden deneyebilirsin.");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(1024, image.naturalWidth);
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    const encoded = canvas.toDataURL("image/webp", 0.89);
    if (!encoded.startsWith("data:image/") || encoded.length > 1333358)
      throw Error("Görsel kaydedilemeyecek kadar büyük.");
    if (!form.isConnected || !box.open) return;
    if ($("ingredientText").value.trim() || JSON.stringify(data) !== JSON.stringify(photoInputs()))
      return note("Tarif değiştiği için eski görsel önerisi kullanılmadı.");
    const previous = photo;
    undo.hidden = false;
    undo.onclick = () => {
      photo = previous;
      $("preview").innerHTML = pic(photo);
      undo.hidden = true;
      $("warning").textContent = "";
    };
    photo = encoded;
    file.value = "";
    $("preview").innerHTML = pic(photo);
    form.dataset.dirty = "true";
  } catch (e) {
    if (form.isConnected && box.open) note(e.name === "Error" ? e.message : "Görsel hazırlanamadı. Fotoğrafın korundu.");
  } finally {
    button.textContent = "Gemini ile görsel üret";
    controls.forEach(el => el.disabled = false);
  }
}

function clearPhoto() {
  $("undoDishImage").hidden = true;
  photo = "";
  box.querySelector("form").dataset.dirty = "true";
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
  $("undoDishImage").hidden = true;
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
    choices.add(new Option(displayCase(title) + " · " + slug, slug));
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
function previewSteps() {
  const text = box.querySelector("[name=steps]").value;
  const steps = recipeSteps(text);
  $("stepPreview").replaceChildren(...steps.map(step => {
    const item = document.createElement("li");
    item.textContent = displayCase(step);
    return item;
  }));
  $("stepPreview").hidden = steps.length < 2;
}


function importIngredients() {
  const input = $("ingredientText");
  const entries = input.value.split(/\r?\n/).flatMap(parseIngredientList).filter(([name]) => name);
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
      requestId: editor.dataset.requestId, ing: rows(), bulk: $("ingredientText").value };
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
          `<div class="row">${field("cat", "Kategori", r.cat || cat, "text", 'required list="cats"')}${field("serv", "Porsiyon", id ? (r.serv || profileFor(r)?.servings || "") : "1", "number", 'min="1"')}</div><datalist id="cats">${[...new Set([...categories, ...recipes.map((x) => x.cat), "Kahvaltı", "Ara öğün", "Tatlı", "Ana yemek"])].map((x) => `<option>${esc(x)}</option>`).join("")}</datalist><h3>Malzemeler</h3>
          <details><summary>Toplu malzeme ekle</summary>
          <label>Her satıra bir malzeme yaz<textarea id="ingredientText" placeholder="2 adet yumurta&#10;1 yemek kaşığı zeytinyağı"></textarea></label>
          <button type="button" id="bulkAdd" onclick="importIngredients()">Listeye ekle</button></details>
          <div id="items">${(r.ing || [[]]).map((x) => row(x)).join("")}</div><button type="button" id="addRow" onclick="$('items').insertAdjacentHTML('beforeend',row())">+ Malzeme</button><label>Hazırlanış<textarea required name="steps">${esc(r.steps?.join("\n"))}</textarea></label>
          <ol id="stepPreview" hidden></ol>
          ${upload()}
          ${id && profileFor(r).missing?.length ? '<label><input type="checkbox" id="retryFood"> Kaydederken eksik besinleri tekrar hesapla</label>' : ""}
          <small>Gemini etkinse başlık, malzemeler ve hazırlanış metni dil düzenlemesi ve besin tahmini için Google’a gönderilir.</small>`,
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
    if (event.target.name === "steps") previewSteps();
  };
  editor.addEventListener("click", event => {
    if (event.target.closest("button.plain, #addRow")) editor.dataset.dirty = "true";
  });
}
function saveRecipe(d) {
  if (box.querySelector("input[type=file]").disabled)
    return note("Fotoğrafın yüklenmesini bekle.");
  if ($("ingredientText").value.trim()) importIngredients();
  const steps = recipeSteps(d.steps);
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
        ing: ingredients,
      },
    },
    editing ? page : page === "Tariflerim" ? "Tariflerim" : "Tüm Tarifler",
  );
}
