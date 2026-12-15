# Malikcan Sağlık Food List

Bu paket Cloudflare'da yayındaki herkese açık sürümün kaynak kodudur. Tarif kayıtları D1'de tutulur ve bu arşivde yer almaz. Adresi bilen herkes tarifleri değiştirebilir.

## Geliştirme

Node.js 24 ile paket kökünde aşağıdaki komutları çalıştırın.

```
node cloud/public.cjs
node cloud/public-test.mjs
```

Playwright ve Chrome yüklüyse mobil arayüz testini de çalıştırabilirsiniz.

```
node cloud/public-test.mjs --ui
```

Testler bellek içindeki SQLite veritabanını kullanır. Canlı siteye yazmaz.

## Yayın

Arayüz index.html, style.css ve app.js dosyalarındadır. API kaynağı cloud/public-api.mjs dosyasıdır. Derleme komutu bu kaynaklardan cloud/public-worker.mjs oluşturur. Üretilen dosyayı elle değiştirmeyin.

Worker için DB adlı D1 bağlantısı gerekir. Yalnızca boş bir veritabanını ilk kez hazırlarken cloud/public-schema.sql dosyasını uygulayın. Mevcut veritabanı için şema değişikliği gerekmez.

Yeni arayüz değişiklik isteklerinde delta alanını true gönderir. Böylece sunucu yalnızca işlem sonucunu döndürür. Eski sekmeler için tam liste yanıtı desteklenir. Diğer cihazda yapılan değişiklikleri görmek için sayfayı yenileyin. Tema tarayıcıda saklanır. Yeni tariflerde author alanı zorunludur. İsimsiz eski tariflerde Malikcan Sağlık gösterilir. Kalori tablosu hazır malzeme eşleşmeleri için görüntülenir.

