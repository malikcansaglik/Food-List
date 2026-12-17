---
name: food-list-gelistir
description: Food List uygulamasında özellik ekleme, hata düzeltme, kod sadeleştirme ve performans iyileştirme için kullan.
---

AGENTS.md içindeki “GitHub ve test” adımlarını uygula. Geliştirmeyi GitHub görev dalında yap; Actions testleri başarılı olunca main dalına gönderip doğrula.

- İstenen davranışı ve korunacak davranışı belirle. İlgili olaydan başlayıp yalnızca kullanılan fonksiyonları izle.
- Mevcut yardımcıları kullan. Tekrarlanan istekleri, döngü içindeki sorguları ve gereksiz veri aktarımını kontrol et. Performans iddiasını ölçümle destekle.
- Yetkiyi Worker tarafında doğrula. Eşzamanlı düzenlemelerde sürüm kontrolünü koru.
- Porsiyon ve görüntüleme işlemlerini yerel tut. Gemini çağrısını ilgili içerik değiştiğinde tek istekle sınırla. Hata halinde kullanıcı metnini koru.
- Değişikliği küçük tut. Hatayı yeniden üreten veya yeni davranışı doğrulayan test ekle.
