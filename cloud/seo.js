const siteOrigin = "https://yemek-listem.malikcan-saglik.workers.dev";
const escapePage = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;");

function publicPage(body, type = "text/html") {
  return new Response(body, { headers: {
    ...headers, "X-Robots-Tag": "index, follow", "Content-Type": type + "; charset=utf-8",
    "Cache-Control": "public, max-age=0, must-revalidate",
  } });
}

async function publicRoute(path, db) {
  if (path === "/robots.txt") {
    return publicPage("User-agent: *\nAllow: /\nSitemap: " + siteOrigin + "/sitemap.xml\n", "text/plain");
  }
  if (path === "/sitemap.xml") {
    const {results} = await db.prepare("SELECT id FROM kitchen ORDER BY id").all();
    const urls = ["/", ...results.map(r => "/tarif/" + r.id)];
    return publicPage('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      urls.map(p => "<url><loc>" + siteOrigin + p + "</loc></url>").join("") + "</urlset>", "application/xml");
  }
  const match = /^\/tarif\/([1-9]\d{0,14})$/.exec(path);
  if (!match) return error("Tarif bulunamadı.", 404);
  const row = await db.prepare("SELECT id, revision, json_remove(data,'$.photo') data, length(json_extract(data,'$.photo')) photo FROM kitchen WHERE id=?")
    .bind(Number(match[1])).first();
  if (!row) return error("Tarif bulunamadı.", 404);
  const r = JSON.parse(row.data);
  r.steps = r.steps.flatMap(recipeSteps).map(displayCase);
  r.title = displayCase(r.title);
  r.cat = displayCase(r.cat);
  const url = siteOrigin + path;
  const title = r.title + " tarifi | Malikcan Sağlık Food List";
  const description = r.title + " için malzemeler ve adım adım yapılışı. Porsiyonu seç, ölçüleri ayarla ve tarifi hazırla.";
  const profile = nutritionPlan(r);
  const ingredients = ingredientDisplayRows(r, profile).map(({name, quantity, unit, index, grouped, shared}) => {
    const amount = grouped && index != null ? profile.items[index][1] + " g" : [quantity, unit].filter(Boolean).join(" ");
    const common = shared && [shared.quantity, shared.unit].filter(Boolean).join(" ");
    return displayCase([amount, name].filter(Boolean).join(" ")) + (common ? " (Ortak ölçü: " + common + ")" : "");
  });
  const image = row.photo ? siteOrigin + "/photo/" + row.id + "/" + row.revision : undefined;
  const schema = {
    "@context": "https://schema.org", "@type": "Recipe", url, name: r.title, description,
    image, recipeCategory: r.cat, recipeYield: r.serv ? r.serv + " porsiyon" : undefined,
    recipeIngredient: ingredients, recipeInstructions: r.steps.map(text => ({"@type":"HowToStep", text})),
  };
  const list = values => values.map(v => "<li>" + escapePage(v) + "</li>").join("");
  const meta = `<title>${escapePage(title)}</title>
    <meta name="description" content="${escapePage(description)}">
    <link rel="canonical" href="${url}">
    <meta property="og:title" content="${escapePage(title)}">
    <meta property="og:description" content="${escapePage(description)}">
    <meta property="og:url" content="${url}">
    <meta property="og:type" content="article">
    ${image ? '<meta property="og:image" content="' + image + '">' : ""}
    <script type="application/ld+json">${JSON.stringify(schema).replaceAll("<","\\u003c")}</script>`;
  const article = `<article><a href="/">Tüm tarifler</a><h1>${escapePage(r.title)}</h1>
    ${image ? '<img src="' + image + '" alt="' + escapePage(r.title) + '">' : ""}
    <h2>Malzemeler${r.serv ? " · " + escapePage(r.serv) + " kişilik" : ""}</h2><ul>${list(ingredients)}</ul>
    <h2>Yapılışı</h2><ol>${list(r.steps)}</ol></article>`;
  return publicPage(files["/"][1].replace(/<!--page-meta-->[\s\S]*?<!--end-meta-->/, () => meta)
    .replace('<p role="status">Tarifler yükleniyor…</p>', () => article));
}
