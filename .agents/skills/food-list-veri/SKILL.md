---
name: food-list-veri
description: Food List D1 kayıtları, tarif kurtarma, sahiplik aktarımı, üyelik, favori bütünlüğü ve şema geçişleri için kullan.
---

AGENTS.md içindeki “Bulut ve GitHub” adımlarını uygula. Bulutta yerel SQLite ile dene. GitHub’a yalnızca ilgili kod ve şema dosyalarını gönder. Veri dökümlerini ve yerel veritabanını ekleme.

- Önce hedef ortamı ve kaydı salt okunur sorguyla doğrula. Aynı adlı kişilerde üye, yazar ve tarif kimliklerini ayırt et. Belirsiz hedefe yazma.
- Kurtarmada önce çöp kutusu ve mevcut geri yükleme akışını incele. Yedekten gerekirse yalnızca ilgili kaydı ayrı ortamda çıkar.
- Canlı yazma için talep kapsamını doğrula. Riskli değişiklikten önce GitHub yedeğini doğrula. Parametreli sorgu, sürüm koşulu ve gerektiğinde D1 batch kullan.
- Önce ve sonra ilgili kimlikleri, sahipliği, yönetici favorilerini ve üye yıldızlarını karşılaştır. Beklenmeyen farkta dur. Kişisel verileri rapora dökme.
