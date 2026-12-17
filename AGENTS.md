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

## Bulut ve GitHub

- Codex Bulut'ta mevcut `/workspace/Food-List` dizinini ve Node.js 24 kullan. Kullanıcı istemedikçe yeni worktree oluşturma. Kişisel bilgisayardaki dosyalara güvenme.
- Başlangıçta `git fetch origin main` ile güncel sürümü al. HEAD ile `FETCH_HEAD` arasındaki farkları incele. Temiz ve geride kalan dalı `git merge --ff-only FETCH_HEAD` ile güncelle. İlgisiz commitleri gönderme, kullanıcı çalışmalarını ezme.
- Bağımlılıklar eksikse `npm ci --cache .local/npm-cache --no-audit --no-fund` çalıştır. Önizleme için `npm run dev` kullan. Bulut makinesinde 127.0.0.1:4388 adresinde Food List başlığını doğrula.
- Değişiklikleri `git diff --check` ve `node tools.mjs test` ile denetle. Arayüz değiştiğinde ve yayın öncesinde Chrome ve Playwright ile `NODE_PATH="$PWD/.local/ui/node_modules" node cloud/public-test.mjs --ui` çalıştır.
- Kullanıcı aksini istemedikçe her tamamlanmış ve test edilmiş değişikliği GitHub'a kaydet. Yalnızca görev dosyalarını seç, `git diff --cached --check` ve `git diff --cached` ile içeriği incele ve commit et. Sadece inceleme veya veri işlemi yapıldıysa boş commit oluşturma.
- Varsayılan hedef `main`. `git push origin HEAD:refs/heads/main` kullan. Zorla gönderme. Uzak dal ilerlediyse değişiklikleri koruyarak uzlaştır ve testleri tekrarla. Gönderim engellenirse nedeni ve kaydedilemeyen işi bildir.
- `git ls-remote origin refs/heads/main` çıktısındaki kimliği `git rev-parse HEAD` ile karşılaştır. Eşleşmeyi doğruladıktan sonra GitHub commit bağlantısını, test sonuçlarını ve kalan riskleri bildir. Cloudflare'a yalnızca açık canlı yayın talebiyle geç.
