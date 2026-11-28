📚 KitapKomşu
KitapKomşu, kullanıcıların kitaplarını paylaşabildiği, yeni kitaplar keşfedebildiği ve diğer kullanıcılarla etkileşim kurabildiği web tabanlı bir kitap paylaşım platformudur.

🌐 **Canlı site: [kitapkomsu.onrender.com](https://kitapkomsu.onrender.com)**

> Backend ücretsiz planda çalıştığı için bir süre kullanılmadığında uyku moduna geçer; bu durumda ilk açılış 30–60 saniye sürebilir.

🚀 Proje Özellikleri

* 📚 Kitap ekleme, düzenleme, silme ve paylaşma
* 🔎 Kitap keşfetme ve arama
* ❤️ Favorilere kitap ekleme
* 💬 Kullanıcılar arası gerçek zamanlı mesajlaşma, okunmamış mesaj takibi
* 🔔 Bildirim sistemi (kullanıcı tercihlerine göre özelleştirilebilir)
* 👤 Kullanıcı hesabı ve profil yönetimi, hesap silme
* 🗺️ Harita tabanlı özellikler (konum paylaşımı, yol tarifi)
* 🏅 Rozet sistemi
* 🔐 Kullanıcı kaydı, girişi, şifre değiştirme ve oturum yönetimi
* 📱 Telefon ve bilgisayar uyumlu arayüz

🛠️ Kullanılan Teknolojiler

Frontend
* HTML
* CSS
* JavaScript (vanilla, ES6 modülleri)

Backend
* Python
* FastAPI
* PostgreSQL (Neon üzerinde host ediliyor)

Yayın
* Site ve API: Render
* Veritabanı: Neon

📁 Proje Yapısı

```
KitapKomsu/
│
├── kitapkomsu-frontend/
│   ├── js/
│   ├── img/
│   ├── index.html
│   └── style.css
│
├── kitapkomsu-backend/
│   ├── app/
│   │   ├── db/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routers/
│   │   └── main.py
│   └── requirements.txt
│
├── .gitignore
└── README.md
```