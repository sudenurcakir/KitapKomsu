from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from app.routers import auth, books, conversations, notifications, settings, live
import os

from app.db.database import init_db

load_dotenv()  # .env dosyasındaki değişkenleri okur

app = FastAPI(
    title="KitapKomşu API",
    swagger_ui_parameters={"persistAuthorization": True}
)

# Frontend'in bu API'ye istek atabilmesi için izin veriyoruz.
# Bu olmadan tarayıcı güvenlik gereği isteği bloklar (CORS hatası).
# Birden fazla adres virgülle ayrılabilir, örn:
#   FRONTEND_ORIGIN=https://kitapkomsu.netlify.app,http://127.0.0.1:5500
FRONTEND_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in os.getenv("FRONTEND_ORIGIN", "http://127.0.0.1:5500").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Uygulama ayağa kalkarken veritabanı tablolarını hazırla
init_db()

# auth.py içindeki route'ları (login, register) uygulamaya bağlıyoruz
app.include_router(auth.router)
app.include_router(books.router)
app.include_router(conversations.router)
app.include_router(notifications.router)
app.include_router(settings.router)
app.include_router(live.router)


@app.get("/")
def root():
    """Tarayıcıdan localhost:8000 açtığında API'nin çalıştığını görmek için basit bir test."""
    return {"message": "KitapKomşu API çalışıyor"}