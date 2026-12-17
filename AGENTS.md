# Food List

Türkçe ve kısa yanıt ver. Önce GitHub main dalının güncel commit kimliğini kontrol et. Terminal kullanıyorsan `git status -sb` ile çalışma alanını da kontrol et. İstekle ilgili dosyalardan başla. Kullanıcının diğer değişikliklerini koru.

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

## GitHub ve test

- GitHub ana kaynaktır. Codex Bulut veya yerel bilgisayar zorunlu değildir. Mevcut depoyu kullan; kullanıcı istemedikçe yeni depo veya worktree oluşturma.
- Başlangıçta main dalının güncel commit kimliğini ve ilgili dosyaları al. Terminal varsa `git fetch origin main` ile HEAD farkını incele. İlgisiz değişiklikleri koru.
- İstenen değişiklikleri güncel main üzerinden açılan ayrı bir görev dalında yap. Sadece ilgili dosyaları commit et; farkı ve kapsamı incele. Terminal varsa `git diff --check` ve `git diff --cached --check` uygula. Sadece inceleme yapıldıysa boş commit oluşturma.
- GitHub Actions içindeki Food List tests akışı Node.js 24, Chrome ve Playwright ile `npm test -- --ui` çalıştırır. API, arayüz ve izole D1 testlerinin sonuçlarını görev dalındaki son commit için doğrula. Başarısız testleri düzeltip yeniden çalıştır; sonuç bekleniyorsa veya doğrulanamıyorsa bunu bildir.
- Terminal varsa bağımlılıkları `npm ci --no-audit --no-fund` ile kurabilir, `npm run dev` ile önizleyebilirsin. Ayrı bulut önizleme ortamı veya ek önizleme akışı oluşturma. Kullanıcı görsel kontrol isterse mevcut Playwright testi sırasında yalnızca ilgili ekranın görüntüsünü al; gereksiz ekran görüntüsü ve rapor saklama. Gerçekleştiremediğin kontrolleri yapılmış gibi gösterme.
- Testler başarıyla tamamlandıktan sonra main dalını zorlamadan güncelle. Main ilerlemişse görev değişikliklerini koruyarak uzlaştır ve testleri tekrarla. GitHub üzerinden commit ve dal kimliklerini kontrol et; terminal varsa `git ls-remote origin refs/heads/main` ile doğrula.
- Main commit bağlantısını, test sonuçlarını ve kalan riskleri bildir. Cloudflare'a yalnızca açık canlı yayın talebiyle food-list-yayin becerisine göre geç. Food List release akışı yalnızca manuel onayla main üzerinde çalışır; GitHub test akışı canlı yayını tetiklemez. Manuel tetikleme aracın yoksa kullanıcıya GitHub üzerinden başlatma adımlarını ver; yayın yapılmış gibi bildirme.
