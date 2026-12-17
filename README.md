# Food List

Tarif ve besin takibi uygulaması. Kaynak kodun ana kopyası GitHub'daki `main` dalıdır. Canlı site mevcut Cloudflare Worker ve D1 veritabanını kullanır.

## Geliştirme

1. [AGENTS.md](AGENTS.md) ve ilgili [proje becerisini](.agents/skills) oku.
2. Güncel `main` üzerinden ayrı bir görev dalı aç ve yalnızca istenen dosyaları değiştir.
3. GitHub Actions testlerini kontrol et. Testler başarısızsa düzeltip tekrar çalıştır.
4. Başarılı değişiklikleri `main` dalına aktar ve commit kimliğini doğrula.

Codex Cloud veya VS Code zorunlu değildir. Geliştirme kuralları ve beceriler GitHub'da tutulur.

## Testler

[GitHub Actions](https://github.com/malikcansaglik/Food-List/actions) içindeki **Food List tests** akışı her kod gönderiminde Node.js 24, Chrome ve Playwright kullanarak API, arayüz ve izole D1 testlerini çalıştırır. Başarı durumunu `API PASS`, `UI PASS` ve `D1 PASS` çıktılarıyla doğrula. Testler canlı verilere erişmez. Gereksiz ekran görüntüsü ve rapor saklanmaz.

İsteğe bağlı yerel önizleme için Node.js 24 ile `npm ci` ve `npm run dev` çalıştır; http://127.0.0.1:4388 adresini aç. `npm test` komutu API ve D1 testlerini çalıştırır.

## Tarayıcıda önizleme

[Food List preview](https://github.com/malikcansaglik/Food-List/actions/workflows/preview.yml) başarılı main testlerinden sonra ayrı Worker ve D1'i günceller. İlk kullanımda GitHub Settings → Secrets and variables → Actions → New repository secret ile `PREVIEW_ACCESS_PASSWORD` adında rastgele, en az 32 karakterli (ASCII) bir parola tanımla. Ardından preview akışında **Run workflow** ile main'i başlat.

Akış PREVIEW PASS sonucunu verdiğinde https://yemek-listem-preview.malikcan-saglik.workers.dev/ adresini `preview` kullanıcı adı ve bu parola ile aç. Önizlemede yalnızca örnek tarifler ve deneme hesapları bulunur. Tarifleri düzenlemek için ayrı bir deneme hesabı aç; tüm örnek tarifleri düzenleme yetkisi istersen ilk yönetici kaydını `/#admin-kurulum` adresinden aynı önizleme parolasıyla oluştur. Canlı hesabının parolasını kullanma. Gerçek Gemini çağrıları önizlemede kapalıdır. Önizleme değişiklikleri canlı siteye taşınmaz.

## Veriler

- Canlı tarifler, üyeler, favoriler ve kişisel ayarlar Cloudflare D1'de kalır.
- Yerel önizleme `.local/preview.sqlite` dosyasını kullanır; varsa `.seed.json` başlangıç verisini okur. Yerel tarifler yayınla canlıya taşınmaz.
- Yerel veritabanı, veri kopyaları, anahtarlar ve hesap bilgileri Git dışında tutulur.
- Mevcut GitHub Actions yedekleme akışı korunur.

## Canlı yayın

GitHub'a kod göndermek veya test çalıştırmak canlı yayını tetiklemez. Yalnızca açık yayın talebiyle [yayın becerisindeki](.agents/skills/food-list-yayin/SKILL.md) test, yedekleme ve doğrulama adımları uygulanır.

Hedef mevcut `yemek-listem` Worker ve D1 bağlantısıdır. [Food List release](https://github.com/malikcansaglik/Food-List/actions/workflows/release.yml) akışında **Run workflow** seç, `main` dalını ve yayın onayını seçerek başlat. Akış başarılı test, şifreli D1 yedeği, veri bütünlüğü ve canlı dosya kontrollerini zorunlu tutar. Mevcut Cloudflare Actions gizli değişkenlerinin yayın yetkisi olmalıdır. Panelde yapılan kod değişiklikleri sonraki yayında üzerine yazılabilir.
