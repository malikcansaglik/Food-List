# Food List

Türkçe ve kısa yanıt ver. Önce `git status -sb` ile çalışma alanını kontrol et. İstekle ilgili dosyalardan başla. Kullanıcının diğer değişikliklerini koru.

## Proje haritası

- Arayüz ve hesap için `index.html`, `style.css`, `app.js`, `recipe-editor.js`, `account.js`.
- Tarif, porsiyon ve besin hesabı için `recipe-tools.js`, `food.js`, `nutrition.js`.
- Worker, yetki ve Gemini için `cloud/public-api.mjs`, `cloud/auth.js`, `cloud/gemini.js`. `cloud/public-worker.mjs` derleme çıktısıdır.

## Çalışma kuralları

- Mevcut `malikcansaglik/Food-List` deposunu ve `yemek-listem` Worker ile D1 bağlantısını kullan. Yeni altyapı oluşturma.
- Tarifleri, sahipliği, üyelikleri, kişisel ayarları ve favorileri koru. Canlı veriyi yalnızca açıkça istenen kapsamda değiştir. Denemelerde yerel veri kullan.
- Anahtarları, şifreleri ve yedekleri kaynak koda veya rapora ekleme. Yedekleme için mevcut GitHub Actions akışını kullan.
- Göreve uygun beceriyi seç. Özellik ve hata düzeltmede `food-list-gelistir`, arayüzde `food-list-tasarim`, D1 işlemlerinde `food-list-veri`, incelemede `food-list-denetle` kullan.
- Açık yayın talebinde `food-list-yayin` akışını uygula. “Yayınla” yeterlidir. Yalnız GitHub'a gönderme talebi canlı yayını kapsamaz.

## Kontrol

Kod değişince `git diff --check` ve `node tools.mjs test` çalıştır. Arayüz değişince ayrıca PowerShell'de şu komutları kullan.

```powershell
$env:NODE_PATH = (Resolve-Path .local/ui/node_modules).Path
node cloud/public-test.mjs --ui
```

Sonuçta değişikliği, doğrulanan davranışı ve varsa kalan riski belirt.
