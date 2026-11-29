# 📚 KitapKomşu

**Kitaplar raflarda değil, komşularda yaşasın.**

[![Testler](https://github.com/sudenurcakir/KitapKomsu/actions/workflows/tests.yml/badge.svg)](https://github.com/sudenurcakir/KitapKomsu/actions/workflows/tests.yml)

KitapKomşu, mahallendeki okurların paylaşmak istediği kitapları bulup ödünç isteyebildiğin, kendi kitaplarını da komşularınla paylaşabildiğin bir web uygulaması. Kitabı bul, sahibine yaz, buluşmayı planla, okuyup geri ver.

🌐 **Canlı site: [kitapkomsu.onrender.com](https://kitapkomsu.onrender.com)**

> Backend ücretsiz planda çalıştığı için 15 dakika kullanılmadığında uyku moduna geçer; ilk açılış 30–60 saniye sürebilir, sonrası hızlıdır.

<p align="center">
  <img src="docs/ekran-goruntuleri/masaustu-kesfet.webp" alt="Bilgisayarda Keşfet sayfası: giriş görseli ve yakındaki kitapların kapaklı kartları" width="100%">
</p>

<p align="center">
  <img src="docs/ekran-goruntuleri/telefon-kesfet.webp" alt="Telefonda Keşfet sayfası" width="32%">
  &nbsp;&nbsp;
  <img src="docs/ekran-goruntuleri/telefon-sohbet.webp" alt="Telefonda sohbet: mesajlar ve paylaşılan konumun küçük haritası" width="32%">
</p>

---

## ✨ Özellikler

**Kitaplar**
- Kitap ekleme, düzenleme ve silme
- Kitap eklerken **kapak seçimi**: kapak adayları Open Library'den (yedek olarak Google Books'tan) otomatik getirilir, doğru olanı seçersin
- Başlık, yazar ve kategoriye göre arama ve filtreleme
- Favoriler ve görüntülenme sayısı

**Ödünç alma süreci**
- Ödünç isteği gönderme; kitap sahibinin isteği kabul ya da reddetmesi
- Teslim tarihi belirleme, buluşma için sohbetten konum paylaşma
- Teslim edildi → iade → karşılıklı puanlama adımları
- Verdiğin ve aldığın ödünçlerin geçmişi

**Mesajlaşma ve bildirimler**
- Kitap üzerinden birebir sohbet, okunmamış mesaj sayacı
- Yeni mesajlar ve bildirimler sayfa yenilenmeden birkaç saniye içinde gelir

**Harita ve gizlilik**
- Kitapları haritada görme (OpenStreetMap), kitabın yaklaşık konumuna Google, Apple ya da Yandex Haritalar ile yol tarifi
- Başkaları tam adresini değil, yaklaşık **~500 m'lik bölgeni** görür
- "Konumumu paylaş" ve "Mesafemi göster" ayarlarıyla konumunu tamamen gizleyebilirsin

**Hesap**
- Kayıt ve giriş, profil düzenleme, şifre değiştirme, hesap silme
- Hatalı şifre denemelerine sınır (şifre tahminine karşı koruma)
- Bildirim tercihleri, karanlık mod, rozetler
- Telefon ve bilgisayar uyumlu arayüz

---

## 🛠️ Teknolojiler

| Katman | Kullanılan |
|---|---|
| Arayüz | HTML, CSS, JavaScript (framework yok, ES modülleri), Leaflet |
| API | Python 3.13, FastAPI, Uvicorn |
| Veritabanı | PostgreSQL ([Neon](https://neon.tech)), psycopg2 + bağlantı havuzu |
| Kimlik doğrulama | JWT (python-jose), bcrypt ile şifre özeti (passlib) |
| Harici servisler | OpenStreetMap (harita), Open Library ve Google Books (kitap kapakları) |
| Yayın | [Render](https://render.com): site (Static Site) + API (Web Service), Neon: veritabanı |

## 🧭 Nasıl çalışıyor?

```
 Tarayıcı ──► kitapkomsu.onrender.com          (statik site: HTML/CSS/JS)
    │
    └──────► kitapkomsu-api.onrender.com/api   (FastAPI)
                         │
                         └──► Neon PostgreSQL   (Frankfurt)
```

- Arayüz derleme gerektirmeyen düz dosyalardan oluşur. Backend adresi tek bir yerde, [`kitapkomsu-frontend/js/config.js`](kitapkomsu-frontend/js/config.js)'te tanımlıdır: site bilgisayarda (`127.0.0.1`) açılınca yerel API'ye, yayında Render'daki API'ye bağlanır.
- Canlı güncellemeler için arayüz 4 saniyede bir `GET /api/live` ile "değişen bir şey var mı?" diye sorar. Yalnızca değişen kısım (sohbetler ya da bildirimler) yeniden yüklenir. Sekme arka plandayken sorgulama durur.
- Veritabanı tabloları uygulama açılırken [`schema.sql`](kitapkomsu-backend/app/db/schema.sql)'den otomatik oluşturulur.
- API belgeleri: [kitapkomsu-api.onrender.com/docs](https://kitapkomsu-api.onrender.com/docs)

---

## 🧠 Teknik kararlar

Projeyi geliştirirken verdiğim başlıca kararlar, nedenleri ve bedelleri:

**Canlı güncelleme için WebSocket yerine kısa aralıklı sorgulama (polling).**
Backend Render'ın ücretsiz planında tek bir süreçte çalışıyor ve boşta kalınca uyuyor; sürekli açık WebSocket bağlantıları bu ortamda kırılgan olurdu. Bunun yerine arayüz 4 saniyede bir `GET /api/live` ile tek bir hafif sorgunun sonucunu (sohbet sayısı, son mesaj kimliği, okunmamış sayısı, bildirim sayısı gibi değerlerden oluşan bir "imza") alır. İmza değişmediyse hiçbir şey yüklenmez; değiştiyse sadece ilgili liste yeniden çekilir. Sekme arka plandayken sorgulama durur. Bedeli: mesajlar anında değil birkaç saniye içinde gelir ve boşta da küçük istekler gider. Kullanıcı sayısı artarsa Server-Sent Events ya da WebSocket'e geçmek doğal bir sonraki adım.

**Konum gizliliği sunucuda uygulanıyor.**
Konumu sadece arayüzde gizlemek yetmez; API'yi doğrudan çağıran biri tam koordinatları görebilirdi. Bu yüzden API, kitabın sahibi dışındaki herkese koordinatları ~500 m'lik bir ızgaraya (0,005°) yuvarlayarak gönderir. "Konumumu paylaş" kapalıysa konum hiç gönderilmez. Aynı bölgedeki kitaplar haritada üst üste binmesin diye her kitaba kimliğine göre sabit, küçük bir kaydırma uygulanır (rastgele olsaydı iğneler her yenilemede yer değiştirirdi).

**Veritabanı bağlantı havuzu.**
Neon'a her istekte yeni bağlantı açmak (TCP + TLS el sıkışması) istek başına yaklaşık 1 saniye ekliyordu. `psycopg2`'nin `ThreadedConnectionPool`'u ile bağlantılar tekrar kullanılıyor. Neon kullanılmayan veritabanını uyuttuğunda açık bağlantılar kopabildiği için 30 saniyeden uzun boşta kalan bağlantı kullanılmadan önce yoklanıyor, kopmuşsa yenisi açılıyor. Havuz dolarsa geçici bir bağlantı açılıyor; bağlantı havuza dönerken yarım kalmış işlem geri alınıyor.

**Güvenlik.**
- Şifreler bcrypt ile özetleniyor; oturumlar JWT ile. `JWT_SECRET` eksik ya da 32 karakterden kısaysa backend bilerek açılmıyor.
- Kapak adresi ve kitap rengi sayfaya yazıldığı için XSS'e açıktı: sunucu artık sadece `https://` kapak adreslerini ve `#hex` renkleri kabul ediyor, arayüz de bu değerleri kaçışlayarak (escape) yazıyor.
- Kitabı sadece sahibi düzenleyip silebiliyor; görüntülenme ve favori sayaçlarını istemci değil sunucu, tek bir atomik `UPDATE` ile artırıyor (aynı anda gelen görüntülenmeler kaybolmuyor).
- Hatalı giriş denemeleri e-posta başına (15 dakikada 5) ve IP başına (15 dakikada 20) sınırlı.

**Kitap kapakları için önce Open Library.**
Kapaklar başta sadece Google Books'tan alınıyordu, ancak anahtarsız kullanımda tüm kullanıcılar ortak bir günlük kotayı paylaşıyor ve kota sık sık doluyordu (429). Open Library anahtar istemiyor ve Türkçe baskıları da var; ana kaynak o oldu, Google yedekte kaldı. İlk arama sonucu sık sık yanlış baskı çıktığı için kapak otomatik seçilmiyor, kullanıcı adaylar arasından seçiyor.

**Framework'süz arayüz.**
Arayüz derleme adımı olmayan düz HTML/CSS/JavaScript (ES modülleri). Böylece her yerde statik dosya olarak yayınlanabiliyor ve kurulum gerektirmiyor. Bedeli: bileşen yapısı ve durum yönetimi elle kuruldu; proje büyüdükçe bir framework'e (ör. React, Svelte) geçmek düşünülebilir.

**Site için Netlify yerine Render.**
Site önce Netlify'da yayınlandı, ancak bazı Türk internet sağlayıcıları `*.netlify.app` adreslerine erişimi engelliyor. Hedef kitle Türkiye'de olduğu için site de Render'a (`*.onrender.com`) taşındı.

**Testler gerçek veritabanına dokunamaz.**
Testler yalnızca ayrı bir `TEST_DATABASE_URL` verildiğinde çalışır; CI'da her seferinde boş bir PostgreSQL açılır. Testler mevcut verilere dayanmaz, sadece kendi oluşturdukları kayıtlara bakar ve sonunda bunları siler.

---

## 💻 Kendi bilgisayarında çalıştırma

**Gerekenler:** Python 3.13 (3.14 de çalışır), bir PostgreSQL veritabanı (Neon'un ücretsiz planı yeterli), VS Code + Live Server eklentisi.

### 1. Backend

```bash
cd kitapkomsu-backend
python -m venv venv
venv\Scripts\activate          # macOS / Linux: source venv/bin/activate
pip install -r requirements.txt
```

`kitapkomsu-backend/.env` dosyası oluştur (bu dosya `.gitignore`'da, depoya girmez):

| Değişken | Açıklama |
|---|---|
| `DATABASE_URL` | PostgreSQL bağlantı adresi (Neon'da "pooled" bağlantı) |
| `JWT_SECRET` | Oturum anahtarlarını imzalayan gizli değer, **en az 32 karakter**. Eksik ya da kısaysa backend bilerek açılmaz. |
| `FRONTEND_ORIGIN` | API'ye istek atmasına izin verilen site adres(ler)i, virgülle ayrılır. Yerelde: `http://127.0.0.1:5500` |

Rastgele bir `JWT_SECRET` üretmek için:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Sonra API'yi başlat:

```bash
uvicorn app.main:app --reload --port 8000
```

`http://127.0.0.1:8000/docs` adresinde API belgelerini görebilirsin.

### 2. Arayüz

`kitapkomsu-frontend/index.html` dosyasını VS Code'da **Live Server** ile aç. Adres çubuğunda `http://127.0.0.1:5500` olmalı. `localhost` yazıyorsa `127.0.0.1` ile değiştir; API yalnızca `FRONTEND_ORIGIN`'deki adrese izin verir.

### 3. Testler

Backend için 50 otomatik test var ([`kitapkomsu-backend/tests/`](kitapkomsu-backend/tests)). Kayıt ve giriş, hatalı giriş denemesi sınırı, kitap işlemleri ve yetki kontrolleri, XSS'e karşı doğrulama, konum gizliliği, ödünç alma akışının tüm adımları, mesajlaşma, bildirimler, canlı güncelleme ve CORS'u kapsıyor.

Testler gerçek veritabanına yanlışlıkla dokunmasın diye **yalnızca ayrı bir test veritabanı verildiğinde** çalışır:

```bash
cd kitapkomsu-backend
pip install -r requirements-dev.txt
TEST_DATABASE_URL=postgresql://kullanici:sifre@localhost:5432/kitapkomsu_test pytest
```

GitHub'a her gönderimde [GitHub Actions](.github/workflows/tests.yml) sıfırdan boş bir PostgreSQL açıp testleri çalıştırır, ayrıca arayüzdeki tüm JavaScript dosyalarını sözdizimi hatasına karşı denetler.

---

## 🚀 Yayına alma (Render + Neon)

**API (Render → New → Web Service)**

| Ayar | Değer |
|---|---|
| Root Directory | `kitapkomsu-backend` |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Region | Frankfurt (veritabanıyla aynı bölge) |
| Ortam değişkenleri | `DATABASE_URL`, `JWT_SECRET` (yereldekinden **farklı** olsun), `FRONTEND_ORIGIN` |

Python sürümü [`kitapkomsu-backend/.python-version`](kitapkomsu-backend/.python-version) dosyasından okunur.

**Site (Render → New → Static Site)**

| Ayar | Değer |
|---|---|
| Root Directory | `kitapkomsu-frontend` |
| Build Command | boş |
| Publish Directory | `.` |

Site adresi belli olunca API'deki `FRONTEND_ORIGIN`'e ekle, örneğin `https://kitapkomsu.onrender.com,http://127.0.0.1:5500`. API adresi değişirse [`config.js`](kitapkomsu-frontend/js/config.js)'teki `PRODUCTION_API`'yi güncelle.

> **Not:** Site Netlify'da da çalışır (ayarlar [`netlify.toml`](kitapkomsu-frontend/netlify.toml)'da), ancak bazı Türk internet sağlayıcıları `*.netlify.app` adreslerine erişimi engelliyor. Bu yüzden ana adres olarak Render kullanılıyor.

---

## 📁 Proje yapısı

```
KitapKomsu/
├── kitapkomsu-frontend/
│   ├── index.html
│   ├── style.css
│   ├── img/                  # giriş görseli
│   └── js/
│       ├── main.js           # sayfa geçişleri, üst menü, bildirimler, uygulamanın başlangıcı
│       ├── profile.js        # profil sayfası ve ödünç geçmişi pencereleri
│       ├── config.js         # backend adresi (yerel / yayın)
│       ├── api.js            # API çağrıları
│       ├── session.js        # giriş, kayıt, oturum anahtarı
│       ├── state.js          # uygulama durumu, sunucudan veri yükleme
│       ├── bookCard.js       # kitap kartı, kitap detayı, ekle/düzenle
│       ├── covers.js         # kapak arama ve seçme
│       ├── chat.js           # sohbet penceresi ve mesajlar sayfası
│       ├── live.js           # canlı güncelleme (4 sn'de bir kontrol)
│       ├── mapView.js        # harita sayfası
│       ├── mapTiles.js       # harita altlığı (OpenStreetMap)
│       ├── settings.js       # ayarlar sayfası
│       ├── badges.js         # rozetler
│       └── login.js, utils.js  # giriş ekranı; ortak yardımcılar ve modüller arası olay kanalı
│
├── kitapkomsu-backend/
│   ├── requirements.txt
│   ├── requirements-dev.txt  # testler için (pytest, httpx)
│   ├── .python-version
│   ├── tests/                # otomatik testler
│   ├── pytest.ini
│   └── app/
│       ├── main.py           # FastAPI uygulaması, CORS
│       ├── db/
│       │   ├── database.py   # PostgreSQL bağlantı havuzu
│       │   └── schema.sql    # tablolar
│       ├── middleware/
│       │   ├── auth.py         # JWT doğrulama
│       │   └── rate_limit.py   # hatalı giriş denemesi sınırı
│       ├── models/schemas.py   # istek/yanıt şemaları ve doğrulamalar
│       └── routers/          # auth, books, conversations, notifications, settings, live
│
├── .github/workflows/tests.yml  # GitHub Actions: her gönderimde testler
└── docs/ekran-goruntuleri/
```
