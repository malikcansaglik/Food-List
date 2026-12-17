---
name: food-list-yayin
description: Food List projesinde “yayınla”, “yayına al”, “canlıya al” veya “yayın döngüsünü çalıştır” isteğiyle test, GitHub gönderimi, GitHub yedeği, mevcut Cloudflare Worker yayını ve veri doğrulamasını yürüt.
---

AGENTS.md içindeki “GitHub ve test” adımlarını uygula. GitHub’a gönderim tek başına canlı yayın izni vermez. Test akışı yayın yapmaz. Yayın için mevcut yetkili terminal ortamı ve Cloudflare/GitHub erişimi gerekir; bu erişim yoksa dur ve eksikliği bildir. GitHub Actions üzerinden ayrı yayın akışı henüz yapılandırılmamıştır.

Proje kökünde çalış. Açık yayın talebi tüm akışa yeter. Yalnızca kod düzenleme, analiz veya GitHub gönderimi istendiğinde kapsamı genişletme.

1. git status -sb, git fetch origin main ve git diff ile kapsamı incele. Hedef malikcansaglik/Food-List main ve mevcut yemek-listem Worker ile D1 olmalı. İlgisiz dosya, anahtar, yerel yapılandırma veya veri ekleme. Yeni kaynak oluşturma. Veri silme, taşıma veya şema değişikliği yapma.
2. Yayınlanacak main commit için Food List tests akışının başarılı olduğunu doğrula. Beceri dizinindeki `scripts/check.ps1` dosyasını referans al. Linux'ta `wrangler.cmd` yerine `node_modules/.bin/wrangler` kullanarak dosyadaki salt okunur D1 sorgusunu aynı hedef ve seçeneklerle çalıştır. Sayımları sakla. Yapılandırma, yetki veya kontrol eksikse yayına geçme.
3. Yetkili terminalde ortak akışla GitHub main ve HEAD eşitliğini doğrula. Zaten gönderilmiş değişikliği tekrar commit etme. Çalışma dizininde gönderilmemiş değişiklik varsa dağıtma.
4. node tools.mjs deploy Yayımla çalıştır. Bu komut GitHub Actions üzerinde yeni yedek alıp doğrular. Yedek başarısızsa yayını atlatma. Başarılı olana kadar çalışan komutu izle. Araçları ikinci kez tetikleme.
5. D1 sorgusunu tekrarla. Linux'ta `scripts/check.ps1` içindeki Live kontrollerini uygula. Uzak main eşitliğini, Wrangler secret list çıktısında GEMINI_API_KEY adının varlığını ve betikteki Node komutuyla canlı dosyaların birebir eşleştiğini doğrula. Önceki sayımlarla karşılaştır. Fark varsa araştır, canlı verilerin üzerine yazma. Değişen özelliği canlıda salt okunur test et. Türkçe olarak site, commit ve yedek bağlantılarını, test sonuçlarını ve varsa belirsizlikleri bildir.
