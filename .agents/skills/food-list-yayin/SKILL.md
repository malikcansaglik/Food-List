---
name: food-list-yayin
description: Food List projesinde “yayınla”, “yayına al”, “canlıya al” veya “yayın döngüsünü çalıştır” isteğiyle test, GitHub gönderimi, GitHub yedeği, mevcut Cloudflare Worker yayını ve veri doğrulamasını yürüt.
---

Proje kökünde çalış. Açık yayın talebi tüm akışa yeter. Yalnızca kod düzenleme, analiz veya GitHub gönderimi istendiğinde kapsamı genişletme.

1. git status -sb, git fetch origin main ve git diff ile kapsamı incele. Hedef malikcansaglik/Food-List main ve mevcut yemek-listem Worker ile D1 olmalı. İlgisiz dosya, anahtar, yerel yapılandırma veya veri ekleme. Yeni kaynak oluşturma. Veri silme, taşıma veya şema değişikliği yapma.
2. git diff --check ve node tools.mjs test çalıştır. PowerShell içinde $env:NODE_PATH=(Resolve-Path .local/ui/node_modules).Path ayarlayıp node cloud/public-test.mjs --ui çalıştır. scripts/check.ps1 dosyasını beceri klasöründen tam yoluyla proje kökünde çağır. Sayımları sakla. Hataları yayın öncesi çöz.
3. İlgili dosyaları açıkça seçerek commit et. Git kimliği eksikse bu depodaki son kullanıcı commitinin GitHub noreply kimliğini yalnız bu commit için kullan. git push origin main çalıştır, zorla gönderme. Uzak main ile HEAD eşit olmalı.
4. node tools.mjs deploy Yayımla çalıştır. Bu komut GitHub Actions üzerinde yeni yedek alıp doğrular. Yedek başarısızsa yayını atlatma. Başarılı olana kadar çalışan komutu izle. Araçları ikinci kez tetikleme.
5. scripts/check.ps1 -Live çalıştır. Önceki sayımlarla karşılaştır. Fark varsa araştır, canlı verilerin üzerine yazma. Değişen özelliği canlıda salt okunur test et. Türkçe olarak site, commit ve yedek bağlantılarını, test sonuçlarını ve varsa belirsizlikleri bildir.
