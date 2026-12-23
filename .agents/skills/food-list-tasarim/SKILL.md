---
name: food-list-tasarim
description: Food List ekranları, görsel düzen, ekran görüntüsü geri bildirimi, tema, mobil uyum ve erişilebilirlik için kullan.
---

AGENTS.md içindeki “GitHub ve test” adımlarını uygula. GitHub Actions ve mevcut Playwright arayüz testlerini kullan. Gerektiğinde hedefli görsel önizleme veya ekran görüntüsü al; her testte saklama. Arayüz testlerinden sonra main dalına gönderimi doğrula.

- Playwright ile ilgili ekranı aç; görsel önizleme gerekiyorsa ve erişim varsa ayrıca incele. Sorunun ortak bileşenden mi tek bir görünümden mi geldiğini belirle.
- Mevcut tipografi, boşluk ve tema değişkenlerini kullan. Hesaba özel renk ve görünüm ayarlarını koru.
- Değişen ekranı 360 px ve masaüstünde, açık ve koyu temada hedefli Playwright testleriyle kontrol et. Uzun Türkçe metin, kaydırma, odak sırası ve dokunma alanlarını dene.
- Form ve pencerelerde kapatma, geri dönüş ve girilmiş değerlerin korunmasını sına; gerektiğinde görsel sonucu incele.

## Tarif fotoğrafları ve galeri

- Ana ekranda tarif galerisi, arama ve kategori filtreleri yer alır. Günün tarifi alanı ekleme. Liste görünümünü ve hesap temalarını koru.
- Menüde, detayda ve kitapta fotoğrafın tamamını göster. Yakınlaştırma ve kenar kırpma uygulama. Kullanıcı fotoğrafı varsa önceliği ona ver.
- Yeni üretimlerde kare kadraj, bütünü görünen tek tabak, geniş masa payı ve yandan doğal ışık kullan. Gemini için ortak yönerge `cloud/gemini.js` içindedir. Kullanıcının üretilen fotoğrafı kaydetmeden önce inceleyebilmesini sağla.
