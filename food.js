// Food data per 100 g: name, kcal, protein, fat, carbohydrate, source.
const nutrientTable = {
  1: [
    "Böreklik yufka",
    242,
    6.84,
    0.88,
    50.11,
    "https://turkomp.tarimorman.gov.tr/food-yufka-boreklik-cig-690",
  ],
  2: [
    "Nar ekşisi",
    308,
    0,
    0,
    77,
    "https://turkomp.tarimorman.gov.tr/food-nar-eksisi-hatay-532",
  ],
  3: [
    "Peynirli ravioli",
    200,
    9,
    2.2,
    36,
    "https://dilaragoze.com/besin/peynirli-ravioli/",
  ],
  4: ["Risoni (kuru makarna eşdeğeri)", 371, 13.04, 1.51, 74.67, 168927],
  1001: ["Tereyağı", 717, 0.85, 81.11, 0.06, 173410],
  1009: ["Cheddar peyniri", 403, 22.87, 33.31, 3.37, 173414],
  1033: ["Parmesan", 392, 35.75, 25, 3.22, 170848],
  1053: ["Krema (%36 yağ)", 340, 2.84, 36.08, 2.84, 170859],
  1116: ["Tam yağlı yoğurt", 61, 3.47, 3.25, 4.66, 171284],
  1123: ["Yumurta", 143, 12.56, 9.51, 0.72, 171287],
  1125: ["Yumurta sarısı", 322, 15.86, 26.54, 3.59, 172184],
  2028: ["Toz kırmızı biber", 282, 14.14, 12.89, 53.99, 171329],
  2044: ["Fesleğen", 23, 3.15, 0.64, 2.65, 172232],
  2046: ["Hardal", 60, 3.74, 3.34, 5.83, 172234],
  2054: ["Kapari", 23, 2.36, 0.86, 4.89, 172238],
  4053: ["Zeytinyağı", 884, 0, 100, 0, 171413],
  4584: ["Ayçiçek yağı", 884, 0, 100, 0, 172338],
  5062: ["Tavuk göğsü (çiğ)", 120, 22.5, 2.62, 0, 171077],
  5096: ["Tavuk but (kemiksiz, derisiz, çiğ)", 121, 19.66, 4.12, 0, 173627],
  6168: ["Acı sos", 11, 0.51, 0.37, 1.75, 174527],
  6194: ["Tavuk suyu", 6, 0.64, 0.21, 0.44, 174536],
  9003: ["Elma", 52, 0.26, 0.17, 13.81, 171688],
  9152: ["Limon suyu", 22, 0.35, 0.24, 6.9, 167747],
  9286: ["Nar taneleri", 83, 1.67, 1.17, 18.7, 169134],
  11109: ["Lahana", 25, 1.28, 0.1, 5.8, 169975],
  11124: ["Havuç", 41, 0.93, 0.24, 9.58, 170393],
  11172: ["Süzülmüş mısır", 67, 2.29, 1.22, 14.34, 169214],
  11206: ["Salatalık", 10, 0.59, 0.16, 2.16, 169225],
  11215: ["Sarımsak", 149, 6.36, 0.5, 33.06, 169230],
  11216: ["Zencefil", 80, 1.82, 0.75, 17.77, 169231],
  11260: ["Mantar", 22, 3.09, 0.34, 3.26, 169251],
  11282: ["Soğan", 40, 1.1, 0.1, 9.34, 170000],
  11291: ["Taze soğan", 32, 1.83, 0.19, 7.34, 170005],
  11333: ["Yeşil biber", 20, 0.86, 0.17, 4.64, 170427],
  11352: ["Patates", 77, 2.05, 0.09, 17.49, 170026],
  11529: ["Domates", 18, 0.88, 0.2, 3.89, 170457],
  11546: ["Domates salçası", 82, 4.32, 0.47, 18.91, 170459],
  11677: ["Arpacık soğan", 72, 2.5, 0.1, 16.8, 170499],
  11821: ["Kapya biber", 26, 0.99, 0.3, 6.03, 170108],
  11959: ["Roka", 25, 2.58, 0.66, 3.65, 169387],
  12023: ["Susam", 573, 17.73, 49.67, 23.45, 170150],
  12155: ["Ceviz", 654, 15.23, 65.21, 13.71, 170187],
  15119: ["Ton balığı (yağda, süzülmüş)", 198, 29.13, 8.21, 0, 173708],
  15121: ["Ton balığı (suda, süzülmüş)", 86, 19.44, 0.96, 0, 173709],
  16123: ["Soya sosu", 53, 8.14, 0.57, 4.93, 174277],
  19296: ["Bal", 304, 0.3, 0, 82.4, 169640],
  19335: ["Şeker", 387, 0, 0, 99.98, 169655],
  20081: ["Un", 364, 10.33, 0.98, 76.31, 168894],
  168927: ["Makarna (kuru)", 371, 13.04, 1.51, 74.67, 168927],
  169731: ["Yumurtalı noodle (kuru)", 384, 14.16, 4.44, 71.27, 169731],
  170110: ["Pişmiş kırmızı biber", 28, 0.92, 0.2, 6.7, 170110],
  170857: ["Krema (%19 yağ)", 195, 2.96, 19.1, 3.66, 170857],
  171060: ["Tavuk ciğeri (çiğ)", 119, 16.92, 4.83, 0.73, 171060],
  171186: ["Sriracha", 93, 1.93, 0.93, 19.16, 171186],
  171265: ["Tam yağlı süt", 61, 3.15, 3.25, 4.8, 171265],
  171563: ["Tavuk bulyon", 198, 14.6, 4.7, 23.5, 171563],
  171796: ["Dana kıyma (%15 yağlı, çiğ)", 215, 18.59, 15, 0, 171796],
  172239: ["Kuru nane", 285, 19.93, 6.03, 52.04, 172239],
  173954: ["Vişne", 50, 1, 0.3, 12.18, 173954],
  174354: ["Kuzu böbreği (çiğ)", 97, 15.74, 2.95, 0.82, 174354],
  175142: ["Levrek (çiğ fileto)", 97, 18.43, 2, 0, 175142],
  167762: ["Çilek",32,0.67,0.3,7.68,167762],
  168462: ["Ispanak",23,2.86,0.39,3.63,168462],
  168482: ["Tatlı patates",86,1.57,0.05,20.12,168482],
  168874: ["Kinoa (kuru)",368,14.12,6.07,64.16,168874],
  168935: ["Pişmiş pirinç",130,2.69,0.28,28.17,168935],
  169094: ["Siyah zeytin",116,0.84,10.9,6.04,169094],
  169097: ["Portakal",47,0.94,0.12,11.75,169097],
  169228: ["Patlıcan",25,0.98,0.18,5.88,169228],
  169246: ["Pırasa",61,1.5,0.3,14.15,169246],
  169249: ["Marul",15,1.36,0.15,2.87,169249],
  169291: ["Kabak",17,1.21,0.32,3.11,169291],
  169593: ["Kakao (şekersiz)",228,19.6,13.7,57.9,169593],
  169703: ["Esmer pirinç (kuru)",367,7.54,3.2,76.25,169703],
  169741: ["Yulaf unu",404,14.66,9.12,65.7,169741],
  169756: ["Pirinç (kuru)",365,7.13,0.66,79.95,169756],
  169961: ["Taze fasulye",31,1.83,0.22,6.97,169961],
  169986: ["Karnabahar",25,1.92,0.28,4.97,169986],
  170379: ["Brokoli",34,2.82,0.37,6.64,170379],
  170416: ["Maydanoz",36,2.97,0.79,6.33,170416],
  170419: ["Bezelye",81,5.42,0.4,14.45,170419],
  170567: ["Badem",579,21.15,49.93,21.55,170567],
  170581: ["Fındık",628,14.95,60.75,16.7,170581],
  170688: ["Bulgur (kuru)",342,12.29,1.33,75.87,170688],
  170923: ["Kimyon",375,17.81,22.27,44.24,170923],
  170931: ["Karabiber",251,10.39,3.26,63.95,170931],
  170938: ["Kuru kekik",276,9.11,7.43,63.94,170938],
  171320: ["Tarçın",247,3.99,1.24,80.59,171320],
  171328: ["Oregano",265,9,4.28,68.92,171328],
  171705: ["Avokado",160,2,14.66,8.53,171705],
  172231: ["Zerdeçal",312,9.68,3.25,67.14,172231],
  172233: ["Dereotu",43,3.46,1.12,7.02,172233],
  172420: ["Mercimek (kuru)",352,24.63,1.06,63.35,172420],
  172688: ["Tam buğday ekmeği",252,12.45,3.5,42.71,172688],
  173420: ["Feta peyniri",265,14.21,21.49,3.88,173420],
  173468: ["Tuz",0,0,0,0,173468],
  173647: ["Su",0,0,0,0,173647],
  173756: ["Nohut (kuru)",378,20.47,6.04,62.95,173756],
  173904: ["Yulaf ezmesi",379,13.15,6.52,67.7,173904],
  173944: ["Muz",89,1.09,0.33,22.84,173944],
  174924: ["Beyaz ekmek",266,8.85,3.33,49.42,174924],
  175167: ["Somon (Atlantik, çiğ)",208,20.42,13.42,0,175167],
  175202: ["Kuru fasulye",333,23.36,0.85,60.27,175202],
};
// USDA SR Legacy portion weights (grams). A salmon slice is an estimate.
// Approximate household weights in grams. Cup entries refer to 240 ml.
const foodWeights = {
  1: {piece: 100}, 5062: {piece: 200}, 1009: {slice: 25},
  11352: {piece: 150}, 174354: {piece: 35}, 1033: {spoon: 5},
  171796: {cup: 200}, 168927: {cup: 100}, 12155: {piece: 5},
  4: {cup: 180}, 11677: {piece: 25}, 171563: {piece: 10},
  3: {portion: 150}, 2044: {leaf: 0.5}, 175142: {fillet: 175},
  11959: {bunch: 100}, 9286: {cup: 174}, 2: {spoon: 20},
  171060: {portion: 125}, 5096: {piece: 120}, 11109: {handful: 40},
  173954: {cup: 155}, 15121: {portion: 80}, 2054: {spoon: 8},
  1001: {spoon: 14.2,cup: 227},
  1053: {spoon: 15},
  1116: {cup: 245},
  1123: {piece: 44},
  1125: {cup: 243},
  2028: {tsp: 2.3,spoon: 6.8},
  2046: {tsp: 5,cup: 249},
  4053: {spoon: 13.5,cup: 216,tsp: 4.5},
  4584: {spoon: 14,cup: 218,tsp: 4.5},
  6168: {tsp: 4.7},
  6194: {cup: 249},
  9003: {piece: 182},
  9152: {piece: 48, cup: 244},
  11124: {piece: 61,slice: 3},
  11172: {cup: 164},
  11206: {piece: 201,slice: 7},
  11215: {clove: 3, cup: 136,tsp: 2.8},
  11216: {tsp: 2},
  11260: {piece: 18,slice: 6},
  11282: {piece: 110},
  11291: {piece: 15,stem: 15},
  11333: {spoon: 9.3,piece: 119},
  11529: {piece: 123},
  11546: {cup: 262,spoon: 16},
  11821: {spoon: 9.3,piece: 119},
  12023: {cup: 144,spoon: 9},
  16123: {spoon: 16,tsp: 5.3,cup: 255},
  19296: {cup: 339,spoon: 21},
  19335: {tsp: 4.2,cup: 200},
  20081: {cup: 125},
  167762: {piece: 12},
  168462: {cup: 30},
  168874: {cup: 170},
  168935: {cup: 158},
  169094: {spoon: 8.4},
  169246: {cup: 89,slice: 6},
  169291: {piece: 196,slice: 9.9},
  169593: {cup: 86,spoon: 5.4},
  169703: {cup: 185},
  169731: {cup: 38,portion: 75},
  169741: {cup: 104},
  169756: {cup: 185},
  170110: {spoon: 11.6},
  170416: {spoon: 3.8},
  170419: {cup: 145},
  170688: {cup: 140},
  170857: {spoon: 15,cup: 240},
  170931: {tsp: 2.3,spoon: 6.9},
  170938: {tsp: 1,spoon: 2.7},
  171186: {tsp: 6.5},
  171265: {cup: 244,spoon: 15},
  171320: {tsp: 2.6,spoon: 7.8},
  171328: {tsp: 1},
  172231: {tsp: 3,spoon: 9.4},
  172239: {tsp: 0.5,spoon: 1.6},
  172420: {cup: 192,spoon: 12},
  172688: {slice: 32},
  173468: {tsp: 6,spoon: 18,cup: 292},
  173756: {cup: 200,spoon: 12.5},
  173904: {cup: 81},
  173944: {piece: 118},
  174924: {slice: 29},
  175202: {cup: 202,spoon: 12.6},
  175167: {slice: 85},
  173647: {cup: 240},
};

// Capitalize standalone display text in Turkish without changing stored data or identifiers.
const displayCase = value => String(value ?? "").trim().replace(
  /^([("'“‘]*)(\p{L})/u, (_, prefix, letter) => prefix + letter.toLocaleUpperCase("tr-TR"),
);
const displayMeasure = value => displayCase(String(value ?? "").toLocaleLowerCase("tr-TR"));
const foodKey = value => value.toLocaleLowerCase("tr-TR").normalize("NFD")
  .replace(/\p{M}/gu, "").replaceAll("ı", "i").trim().replace(/\s+/g, " ");
const foodsByName = new Map(Object.entries(nutrientTable).map(
  ([key, row]) => [foodKey(row[0]), key],
));
for (const [name, key] of Object.entries({
  somon: 175167, "somon fileto": 175167, kekik: 170938, pirinc: 169756,
  bulgur: 170688, nohut: 173756, mercimek: 172420, yulaf: 173904,
  "zeytin yagi": 4053, "kuru sogan": 11282, "toz seker": 19335,
  yogurt: 1116, sut: 171265, yumurta: 1123, hardal: 2046,
})) foodsByName.set(name, String(key));

// Split explicit lists, not preparation notes, alternatives, decimal commas or parentheses.
function ingredientLine(line) {
  const text = line.trim().replace(/^(?:[-–—•▪*]\s*|\d+[.)]\s+)/u, "");
  const match = text.match(/^((?:\d+ )?\d+\/\d+|\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+)?|yarım|çeyrek|bir buçuk)(?:\s*(su bardağı|çay bardağı|yemek kaşığı|tatlı kaşığı|çay kaşığı|bardak|kaşık|adet|tane|diş|dilim|paket|kutu|demet|tutam|kase|gram|gr|g|kg|ml|litre|l))?\s+(.+)$/iu);
  return match ? [match[3], match[1], match[2] || ""] : [text, "", ""];
}

function separateIngredients(name) {
  if (foodsByName.has(foodKey(name)) || /\s(?:veya|ya da|yahut)\s/iu.test(name)) return [name];
  const parts = [];
  let depth = 0, start = 0;
  for (let i = 0; i < name.length; i++) {
    const c = name[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth = Math.max(0, depth - 1);
    else if (!depth && (c === ";" || c === "\n" || c === "," && !(/\d/.test(name[i - 1] || "") && /\d/.test(name[i + 1] || "")))) {
      parts.push(name.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(name.slice(start).trim());
  const result = [];
  for (const part of parts.filter(Boolean)) {
    if (result.length && /^(?:ince|iri|kup|kucuk|ufak|halka|dogranmis|rendelenmis|suzulmus|ufalanmis|ezilmis|haslanmis|yikanmis|soyulmus|istege bagli|arzuya gore)(?:\s|$)/u.test(foodKey(part))) {
      result[result.length - 1] += ", " + part;
      continue;
    }
    // "Ve" alone may describe a product; split only recognizable foods or explicit measures.
    const pair = part.match(/^([^()[\]]+?)\s+ve\s+([^()[\]]+)$/iu);
    const known = value => foodsByName.has(foodKey(ingredientLine(value)[0])) ||
      /^(?:tuz|su|karabiber|pul biber|taze sogan beyazi)$/.test(foodKey(value));
    if (pair && pair.slice(1).every(p => known(p) || ingredientLine(p)[1]))
      result.push(...pair.slice(1).map(p => p.trim()));
    else result.push(part);
  }
  return result.length > 1 ? result : [name];
}

// Preserve a possibly shared mass/volume if only the first food has a measure.
function parseIngredientList(line) {
  const rows = separateIngredients(line).map(ingredientLine);
  const [name, quantity, unit] = rows[0];
  if (rows.length > 1 && quantity && rows.slice(1).every(row => !row[1] && !row[2]) &&
      /^(?:g|gr|gram|kg|ml|l|litre|bardak|kaşık|kase|su bardağı|çay bardağı|yemek kaşığı|tatlı kaşığı|çay kaşığı)$/iu.test(unit))
    return [[rows.map(row => row[0]).join(", "), quantity, unit]];
  return rows;
}

// Save independently specified ingredients separately; never copy a shared measure.
function splitIngredientRow(row) {
  const [name, quantity, unit] = row;
  const parts = separateIngredients(name);
  if (parts.length === 1 || quantity || unit) return [row];
  return parseIngredientList(name);
}

function ingredientDisplayRows(recipe, profile) {
  return recipe.ing.flatMap((row, source) => {
    const [name, quantity, unit] = row;
    const index = profile?.ingredientIndexes ? profile.ingredientIndexes[source] : profile?.items[source] ? source : null;
    const parts = separateIngredients(name);
    if (parts.length === 1 && !Array.isArray(index)) return [{name, quantity, unit, index, source}];
    const available = Array.isArray(index) ? [...index] : [];
    const foodName = j => {
      const key = profile.items[j][0];
      return Array.isArray(key) ? key[0] : nutrientTable[key][0];
    };
    const names = parts.length > 1 ? parts.map(ingredientLine) : available.map(j => [foodName(j), "", ""]);
    const rows = names.map(([name, ownQuantity, ownUnit]) => {
      const normalized = foodKey(name).replace(/\s*\(.*$/, "");
      const key = foodsByName.get(normalized);
      const match = available.findIndex(j => {
        const itemKey = profile.items[j][0], label = foodKey(foodName(j));
        return key != null && String(key) === String(itemKey) ||
          normalized === label || normalized.startsWith(label + " ") || label.startsWith(normalized + " ");
      });
      return {name, quantity: ownQuantity, unit: ownUnit, source, grouped: true,
        index: match < 0 ? null : available.splice(match, 1)[0]};
    });
    for (const j of available) rows.push({name: foodName(j), quantity: "", unit: "", source, grouped: true, index: j});
    // A single aggregate estimate is not an individual amount.
    if (quantity || unit || !Array.isArray(index) && index != null)
      rows[0].shared = {name: row[0], quantity, unit, index: Array.isArray(index) ? null : index};
    return rows;
  });
}

function parseAmount(value) {
  const input = foodKey(value).replace(/^yaklasik /, "")
    .replace(/^(\d+) bucuk$/, "$1.5").replace(" tam ", " ")
    .replace("altida bir", "1/6").replace("ucte bir", "1/3")
    .replace("ucte iki", "2/3").replace("dortte uc", "3/4")
    .replace(/^(\d+) ceyrek$/, "$1 1/4")
    .replaceAll("bir bucuk", "1.5").replaceAll("uc bucuk", "3.5")
    .replaceAll("yarim", "0.5").replaceAll("ceyrek", "0.25")
    .replace(/\biki\b/g, "2").replace(/\bdort\b/g, "4").replaceAll(",", ".");
  if (!/^(?:\d+ )?\d+\/\d+$|^\d+(?:\.\d+)?$/.test(input)) return NaN;
  return input.split(" ").reduce((sum, part) => {
    const [n, d = 1] = part.split("/");
    return sum + n / d;
  }, 0);
}

function splitMeasure(quantity, unit) {
  const value = quantity.trim();
  if (unit.trim()) return [value, unit.trim()];
  const match = value.match(/^((?:\d+ )?\d+\/\d+|\d+(?:[.,]\d+)?|yarım|çeyrek|bir buçuk)\s*([\p{L} ]+)$/iu);
  return match && !/^\s*ila /iu.test(match[2]) ? [match[1], match[2].trim()] : [value, ""];
}

function ingredientGrams(key, quantity, unit) {
  const [amount, measure] = splitMeasure(quantity, unit);
  const count = parseAmount(amount);
  return count * unitGrams(key, measure);
}

function unitGrams(key, measure) {
  const w = foodWeights[key] || {};
  const ml = w.cup / 240 || w.spoon / 15 || w.tsp / 5;
  return {
    dal: w.stem, avuc: w.handful, demet: w.bunch, fileto: w.fillet, porsiyon: w.portion, yaprak: w.leaf,
    g: 1, gr: 1, gram: 1, kg: 1000, kilogram: 1000,
    ml, l: ml * 1000, litre: ml * 1000, "su bardagi": ml * 200,
    "cay kasigi": w.tsp || ml * 5, "tatli kasigi": ml * 10,
    "yemek kasigi": w.spoon || ml * 15,
    "": w.piece, adet: w.piece, tane: w.piece, dis: w.clove, dilim: w.slice,
  }[foodKey(measure)];
}

function localIngredient([name, quantity, unit]) {
  const key = foodsByName.get(foodKey(name).replace(/\s*\(istege bagli\)$/, ''));
  const grams = ingredientGrams(key, quantity, unit);
  return key && Number.isFinite(grams) && grams > 0 ? [key, grams] : null;
}

// Ingredient fingerprint -> servings and food weights in grams.
const profiles = {
  701583294: {
    method:
      "Risoni için kuru makarnanın besin değerlerini kullandık. Sosu %19 yağlı krema, tereyağı ve parmesanla hesapladık.",
    servings: 4,
    items: [
      [4, 165],
      [1001, 14],
      [170857, 200],
      [1033, 35],
    ],
  },
  733113244: {
    method:
      "Kuzu böbreğinin çiğ ağırlığını kullandık. Arpacık soğan, sarımsak ve biberlerle birlikte iki tür yağı da hesaba kattık.",
    servings: 3,
    items: [
      [174354, 500],
      [11677, 140],
      [11215, 10],
      [11821, 100],
      [11333, 50],
      [4053, 27],
      [1001, 9],
    ],
  },
  1096192158: {
    ingredientIndexes: [0, 1, 2, 3, null, 5, 6, 7],
    method:
      "Domates ve salçanın yanında çorbayı koyulaştıran un, tereyağı, tam yağlı süt ve %19 yağlı kremayı hesaba kattık.",
    servings: 6,
    items: [
      [11529, 615],
      [20081, 16],
      [1001, 25],
      [11546, 16],
      [171563, 10],
      [171265, 206],
      [170857, 100],
      [19335, 2],
    ],
  },
  1282297174: {
    ingredientIndexes: [1, 2, null, 3],
    method:
      "Ravioliyi peynir dolgulu kabul ettik. Ceviz, tereyağı ve kırmızı biberi ayrıca hesapladık. Farklı bir iç harç sonucu değiştirebilir.",
    servings: 2,
    items: [
      [3, 300],
      [1001, 30],
      [12155, 30],
      [2028, 1],
    ],
  },
  1392081258: {
    ingredientIndexes: [1, 2, 3, 4, null, 5],
    method:
      "Peynirli raviolinin üzerine domates, taze fesleğen, sarımsak, zeytinyağı ve tereyağıyla hazırlanan sosun değerlerini ekledik.",
    servings: 2,
    items: [
      [3, 300],
      [11529, 300],
      [4053, 14],
      [11215, 6],
      [2044, 6],
      [1001, 5],
    ],
  },
  1494413355: {
    method:
      "Levrek için çiğ fileto ağırlığını kullandık. Mühürleme yağını ve limonlu krema sosundaki tereyağını da hesaba kattık.",
    servings: 2,
    items: [
      [175142, 350],
      [4053, 14],
      [1001, 15],
      [11215, 6],
      [170857, 100],
      [9152, 20],
    ],
  },
  1727506741: {
    ingredientIndexes: [0, 1, 2, 3, 4, 5, 6, 7, 8, null, 9],
    method:
      "Meyve seçeneği olarak elmayı kullandık. Ceviz ve nar tanelerinin yanı sıra nar ekşili, ballı ve hardallı sosu da ekledik.",
    servings: 2,
    items: [
      [11959, 100],
      [9286, 80],
      [11172, 60],
      [9003, 90],
      [12155, 25],
      [4053, 20],
      [2, 15],
      [9152, 20],
      [19296, 7],
      [2046, 5],
    ],
  },
  2276887176: {
    method:
      "Böreklik yufkayı ve çiğ tavuk göğsünü ayrı hesapladık. Sebzeleri, cheddar peynirini ve beşamel için kullanılan süt, un ve tereyağını da ekledik.",
    servings: 4,
    items: [
      [1, 200],
      [5062, 400],
      [11260, 150],
      [11282, 110],
      [11215, 6],
      [11821, 100],
      [11333, 50],
      [11172, 80],
      [11546, 16],
      [1009, 100],
      [20081, 12],
      [171265, 412],
      [1001, 14],
    ],
  },
  2341146825: {
    ingredientIndexes: [0, null, 2, 1, 3],
    method:
      "Patatesi fırına girmeden önceki ağırlığıyla hesapladık. Zeytinyağı, sarımsak ve parmesan da toplama dahil.",
    servings: 3,
    items: [
      [11352, 500],
      [4053, 27],
      [11215, 6],
      [1033, 35],
    ],
  },
  2502830427: {
    method:
      "Tavuk ciğerini çiğ ağırlığıyla hesapladık. Sebzelerle birlikte fırın tepsisine eklenen tereyağı ve zeytinyağını da topladık.",
    servings: 6,
    items: [
      [171060, 1000],
      [11677, 160],
      [11215, 10],
      [11821, 100],
      [11333, 50],
      [4053, 34],
      [1001, 14],
    ],
  },
  2704483403: {
    ingredientIndexes: [0, [3, 4, 5], 1, [6, 7, 8], [9, 10, 11, 12]],
    method:
      "Tavuğun kemiksiz ve derisiz kısmını, yumurtalı noodle’ın kuru ağırlığını kullandık. Tavuk suyu, sebzeler, susam ve sos da toplama dahil.",
    servings: 1,
    items: [
      [5096, 120],
      [169731, 75],
      [6194, 300],
      [11216, 5],
      [11215, 5],
      [11291, 20],
      [11109, 40],
      [11124, 40],
      [11260, 50],
      [16123, 30],
      [1001, 2.5],
      [12023, 5],
      [19335, 2],
    ],
  },
  2912978434: {
    ingredientIndexes: [0, 1, 2, 3, 4, null, 5],
    method:
      "Mayonezin yağını hesaplarken ayçiçek yağını esas aldık. Yumurta sarısını, sarımsağı, hardalı, limon suyunu ve Sriracha’yı ayrıca ekledik.",
    servings: 16,
    items: [
      [1125, 17],
      [11215, 6],
      [2046, 10],
      [9152, 10],
      [171186, 15],
      [4584, 184],
    ],
  },
  3655569386: {
    ingredientIndexes: [0, 4, 5, 6, 7, 8, 9, 10],
    method:
      "Kıymayı çiğ ve %15 yağlı kabul ettik. Kuru makarnaya kıymalı sosun yanı sıra ceviz ve sarımsaklı yoğurdu ekledik.",
    servings: 4,
    items: [
      [171796, 275],
      [168927, 320],
      [1116, 200],
      [11215, 6],
      [11282, 110],
      [11124, 50],
      [12155, 45],
      [11546, 16],
      [11529, 200],
      [172239, 2],
      [4053, 27],
    ],
  },
  3902125067: {
    ingredientIndexes: [0, 1, 2, 3, null, 4],
    method:
      "Tavuk göğsünü çiğ ağırlığıyla hesapladık. Vişne, bal, soya sosu ve zeytinyağının tamamını sosa dahil ettik.",
    servings: 2,
    items: [
      [5062, 350],
      [173954, 150],
      [19296, 42],
      [16123, 56],
      [4053, 14],
    ],
  },
  4236759574: {
    method:
      "Ton balığının süzülmüş ağırlığını, makarnanın kuru ağırlığını kullandık. Yoğurtlu sosu, kapariyi ve diğer sosları da toplama ekledik.",
    servings: 2,
    items: [
      [15121, 125],
      [168927, 50],
      [1116, 80],
      [11206, 165],
      [170110, 80],
      [11172, 45],
      [2046, 8],
      [2054, 13],
      [16123, 5],
      [6168, 2.5],
    ],
  },
};
function signature(r) {
  let h = 2166136261;
  for (const c of JSON.stringify([r.title, r.ing]))
    h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}


// Only the server assigns references to curated ingredients. Never trust form metadata.
function curatedSource(recipe) {
  const id = recipe.source?.id ?? signature({ ing: recipe.ing });
  if (!profiles[id]) return null;
  return recipe.source || { id, rows: recipe.ing.map((_, i) => i) };
}

function ingredientIdentity([name, quantity, unit]) {
  return JSON.stringify([foodKey(name).replace(/\s*\(istege bagli\)$/, ""), foodKey(quantity), foodKey(unit)]);
}

function carryIngredients(recipe, previous) {
  const source = curatedSource(previous || recipe);
  recipe.serv ||= String(profiles[source?.id]?.servings || 1);
  if (!previous || !source && !previous.estimates) return;
  const positions = new Map();
  previous.ing.forEach((row, i) => {
    const key = ingredientIdentity(row);
    if (!positions.has(key)) positions.set(key, []);
    positions.get(key).push(i);
  });
  const rows = recipe.ing.map((row, i) => {
    const old = positions.get(ingredientIdentity(row))?.shift();
    if (previous.estimates?.[old]) (recipe.estimates ??= {})[i] = previous.estimates[old];
    return source?.rows[old] ?? null;
  });
  if (source && rows.some(i => i != null)) recipe.source = { id: source.id, rows };
}

function nutritionPlan(recipe) {
  const source = curatedSource(recipe);
  const original = profiles[source?.id];
  if (original && !recipe.source) return original;
  const items = [], missing = [], ingredientIndexes = [];
  const add = item => items.push(item) - 1;
  let estimated = false;
  const indexFor = i => original.ingredientIndexes ? original.ingredientIndexes[i] : i;
  if (original) {
    // Some older dishes include a base ingredient only in the nutrition profile.
    const mapped = new Set((original.ingredientIndexes || original.items.map((_, i) => i)).flat());
    original.items.forEach((item, i) => { if (!mapped.has(i)) add(item); });
  }
  for (const [i, row] of recipe.ing.entries()) {
    const old = source?.rows[i];
    if (old != null) {
      const index = indexFor(old);
      const copy = j => add(original.items[j]);
      ingredientIndexes.push(index == null || !Array.isArray(index) && !original.items[index]
        ? null : Array.isArray(index) ? index.map(copy) : copy(index));
      continue;
    }
    let item = localIngredient(row);
    if (!item && recipe.estimates?.[i]) {
      const [grams, ...values] = recipe.estimates[i];
      const key = foodsByName.get(foodKey(row[0]));
      item = [key || [row[0], ...values], grams];
      estimated = true;
    }
    if (!item && !zeroEnergy(row)) missing.push(i);
    ingredientIndexes.push(item ? add(item) : null);
  }
  return { items, ingredientIndexes, missing, estimated, automatic: true,
    servings: Number(recipe.serv) || original?.servings || 1,
    method: "Ev ölçüleri malzemeye göre yaklaşık grama çevrilir. Su bardağı 200 ml, yemek kaşığı 15 ml, tatlı kaşığı 10 ml, çay kaşığı 5 ml kabul edilir." };
}

function zeroEnergy([name]) {
  return ["tuz", "su", "sicak su", "soguk su"].includes(foodKey(name));
}

const portionFormat = new Intl.NumberFormat("tr-TR", {
  maximumFractionDigits: 2,
});

// Display estimates only. Keep nutrition and saved weights in grams.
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

// Use familiar household fractions; retain precise amounts separately.
function kitchenRange(amounts, label, precise = false) {
  const household = /^(?:adet|tane|dis|dilim|avuc|demet|fileto|porsiyon|yaprak|paket|kutu|demet|tutam|kase|bardak|kasik|su bardagi|cay bardagi|yemek kasigi|tatli kasigi|cay kasigi|)$/u.test(foodKey(label));
  let values = amounts;
  let approximate = false;
  if (!precise && amounts.length === 2 && amounts[0] >= 1 && /^(adet|tane)$/.test(foodKey(label)))
    values = [Math.floor(amounts[0]), Math.ceil(amounts[1])];
  if (!precise && household) {
    values = values.map(n => {
      if (!Number.isFinite(n) || n < 0) return NaN;
      const whole = Math.floor(n);
      const candidates = [0,1/6,1/4,1/3,1/2,2/3,3/4,1].map(part => whole + part).filter(v => v > 0 || n === 0);
      const nearest = candidates.reduce((a,b) => Math.abs(b-n) < Math.abs(a-n) ? b : a);
      const delta = Math.abs(nearest - n);
      if (delta > Math.max(0.001, n * 0.15)) return NaN;
      if (delta > 0.001) approximate = true;
      return nearest;
    });
    if (!values.every(Number.isFinite)) return null;
  }
  const numbers = [...new Set(values.map(precise ? n => new Intl.NumberFormat("tr-TR", {maximumFractionDigits: 8}).format(n) : kitchenNumber))];
  const joiner = values[1] - values[0] <= 1 ? " veya " : " ila ";
  return [approximate ? "yaklaşık" : "", numbers.join(joiner), label].filter(Boolean).join(" ");
}

function kitchenWeight(name, amounts, key) {
  const ingredient = foodKey(name).replace(/\s*\(.*$/, "");
  const id = key ?? kitchenAliases.get(ingredient) ?? foodsByName.get(ingredient);
  const w = foodWeights[id];
  const largest = Math.max(...amounts);
  if (!largest) return "0";
  if (!w) return null;
  const spoon = unitGrams(id, "yemek kaşığı");
  const labels = ["porsiyon", "fileto", "avuç", "demet", "yaprak", "dal", "diş"];
  if (w.piece && (largest >= w.piece / 5 || !spoon) && Number(id) !== 9152)
    labels.push("adet");
  if (!w.piece) labels.push("dilim");
  if (largest >= spoon * 6 && w.cup) labels.push("su bardağı");
  if (largest >= spoon * 0.7 && !(w.tsp && largest < spoon)) labels.push("yemek kaşığı");
  labels.push("çay kaşığı");
  for (const label of labels) {
    const size = unitGrams(id, label);
    if (!size) continue;
    const values = amounts.map(g => g / size);
    // Check the final rounded value against the original, never round twice.
    const rounded = values.map(n => {
      const scale = n >= 1.5 ? 2 : 4;
      return Math.round(n * scale) / scale;
    });
    if (values.every((n,i) => Math.abs(n - rounded[i]) <= n * 0.1))
      return kitchenRange(rounded, label);
    const simple = kitchenRange(values, label);
    if (simple) return simple;
    const decimals = values.map(n => Number(n.toPrecision(2)));
    return kitchenRange(decimals, label, true);
  }
  return null;
}

function scaledQuantity(quantity, unit, ratio, name, key, precise = false) {
  if (!quantity) return unit;
  const fractions = {"¼":"1/4", "½":"1/2", "¾":"3/4", "⅓":"1/3", "⅔":"2/3"};
  const input = quantity.replace(/^≈\s*/, "").replace(/[¼½¾⅓⅔]/g, part => " " + fractions[part]).trim();
  const [value, measure] = splitMeasure(input, unit);
  const amounts = value.split(/\s*(?:–|-| ila )\s*/).map(part => parseAmount(part) * ratio);
  if (!amounts.every(Number.isFinite))
    return [quantity, unit, ratio === 1 ? "" : "(orijinal)"].filter(Boolean).join(" ");
  const normalized = foodKey(measure);
  if (precise) return kitchenRange(amounts, measure, true);
  if (name && /^(g|gr\.?|gram|kg|kilogram)$/.test(normalized))
    return kitchenWeight(name, amounts.map(n => normalized.startsWith("k") ? n * 1000 : n), key);
  // Only convert a spoon when its type is explicitly known.
  const spoonFactors = {"yemek kasigi":3, "tatli kasigi":2};
  if (spoonFactors[normalized] && amounts.every(n => n > 0 && n < 1)) {
    const smaller = amounts.map(n => n * spoonFactors[normalized]);
    const rounded = smaller.map(Math.round);
    if (rounded.every((n,i) => n > 0 && Math.abs(n-smaller[i]) <= smaller[i]*0.15))
      return (rounded.some((n,i) => Math.abs(n-smaller[i]) > 0.001) ? "yaklaşık " : "") + kitchenRange(rounded,"çay kaşığı");
    const small = kitchenRange(smaller, "çay kaşığı");
    if (small != null) return small;
  }
  if (normalized === "su bardagi" && amounts.every(n => n > 0 && n < 1/6)) {
    const small = kitchenRange(amounts.map(n => n * 200 / 15), "yemek kaşığı");
    if (small != null) return small;
  }
  return kitchenRange(amounts, measure);
}

function isMassMeasure(value) {
  return /(?<!\p{L})(?:kg|kilogram|g|gr|gram)(?!\p{L})/iu.test(value || "");
}

function recipeSteps(text) {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  return lines.flatMap(line => line
    .split(/^\d{1,2}[.)]\s/u.test(line) ? /\s+(?=[•▪]|\d{1,2}[.)]\s)/u : /\s+(?=[•▪]|\d{1,2}\)\s)/u)
    .map(part => part.replace(/^(?:[-–—]\s+|[•▪*]\s*|\d{1,2}[.)]\s+)/u, ""))
    .flatMap(part => part.split(/(?<!\b(?:dk|sn|gr|kg|cm|ml|yakl|vb|vs)\.)(?<=[.!?])\s+(?=[\p{L}\d])/iu))
    .filter(Boolean));
}
