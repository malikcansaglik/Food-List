# Food List

Bu klasör canlı sitenin geliştirme kopyasıdır. Diğer sürümlerin karışmaması için değişiklikleri bu klasörde yap.

## Günlük kullanım

1. Ctrl + Shift + B ile yerel önizlemeyi başlat. Ardından http://127.0.0.1:4388 adresini aç.
2. Görünüm için style.css, sayfa yapısı için index.html, tarifler ve hesaplar için app.js dosyasını düzenle. Kaydedip tarayıcıyı yenile. Sunucu kodu cloud/public-api.mjs değiştiğinde önizlemeyi durdurup yeniden başlat.
3. Ctrl + Shift + P ile Tasks: Run Task (Görevler: Görevi Çalıştır) menüsünü aç. 02 ile testleri çalıştır.
4. İlk yayından önce aynı menüden 03 ile Cloudflare hesabına izin ver. Ardından 04 ile yayını başlatıp Yayımla seçeneğini onayla. Hedef yemek-listem Worker ve mevcut yemek-listem D1 bağlantısıdır. Panelde ayrıca yapılan kod değişiklikleri yayınla üzerine yazılabilir.

## Veriler

Önizleme yalnızca .local/preview.sqlite dosyasını kullanır. Başlangıçtaki 15 tarif .seed.json kopyasından gelir. Canlı tarifler Cloudflare D1 üzerinde kalır. Yerelde eklediğin tarifler yayınla taşınmaz. Ortak tarifleri canlı siteden düzenle.

Bu bilgisayarda görevler Codex ile gelen Node.js 24 ve projeye kurulu Wrangler kullanır. Başka makinede Node.js 24 ve npm ci ile bağımlılıkları kur. Otomatik API testi bellek içinde çalışır.

## GitHub kopyası

Yerel veritabanı, tarif kopyası ve hesap bilgileri Git dışında tutulur. Yeni bilgisayarda yayın için CLOUDFLARE_ACCOUNT_ID ortam değişkenini ayarlayın. Codex çalışma ortamı bulunmuyorsa .vscode/tasks.json içindeki Node.js yolunu node olarak değiştirin. GitHub'a kod göndermek canlı yayını tetiklemez.
