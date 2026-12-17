---
name: food-list-yayin
description: Food List projesinde “yayınla”, “yayına al”, “canlıya al” veya “yayın döngüsünü çalıştır” isteğiyle test, GitHub gönderimi, GitHub yedeği, mevcut Cloudflare Worker yayını ve veri doğrulamasını yürüt.
---

AGENTS.md içindeki “GitHub ve test” adımlarını uygula. GitHub'a gönderim tek başına canlı yayın izni vermez.

1. Güncel main commit kimliğini ve başarılı Food List tests sonucunu doğrula. İlgisiz değişiklikleri gönderme; mevcut yemek-listem Worker ve D1 bağlantısını koru.
2. Yalnızca açık yayın talebinde [Food List release](https://github.com/malikcansaglik/Food-List/actions/workflows/release.yml) akışını main üzerinde, yayın onayıyla bir kez manuel başlat. Akış başlatma aracın yoksa kullanıcıdan GitHub Actions üzerinden Run workflow seçeneğini kullanmasını iste. Otomatik yayın tetikleyicisi oluşturma.
3. Akış mevcut Cloudflare gizli değişkenlerini ve geçici GitHub token'ını kullanır. main, testler, mevcut Worker/D1 bağlantısı, Gemini anahtarı ve D1 bütünlük sayımları doğrulanmadan yayına geçmez. Mevcut backup.yml akışıyla yeni şifreli yedek alır ve başarılı artefaktı doğrular. Yedek veya kontrol başarısızsa yayını atlatma.
4. Yayın sonrasında D1 sayımlarını, Gemini anahtarını, main kimliğini ve canlı dosyaları kontrol eder. RELEASE PASS ve başarılı akış sonucu olmadan yayın doğrulandı deme. Fark varsa canlı veriye yazma, nedeni araştır. Yeni kaynak, şema geçişi veya veri silme yapma.
5. Site, commit, yayın akışı ve yedek bağlantılarını, test sonuçlarını ve kalan riskleri Türkçe bildir. Yetkili yerel terminal kullanılıyorsa mevcut node tools.mjs deploy Yayımla komutu ve scripts/check.ps1 kontrolleri geçerlidir.
