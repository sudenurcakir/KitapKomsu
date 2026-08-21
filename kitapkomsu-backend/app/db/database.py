import sqlite3
from pathlib import Path

# Veritabanı dosyasının nerede duracağını belirliyoruz
DB_PATH = Path(__file__).parent / "kitapkomsu.db"
SCHEMA_PATH = Path(__file__).parent / "schema.sql"


def get_connection():
    """
    Her istek geldiğinde yeni bir veritabanı bağlantısı açar.
    row_factory ayarı sayesinde sonuçları sözlük (dict) gibi kullanabiliyoruz,
    normalde sadece sıralı tuple dönerdi (örn. (1, "Sude", "mail@..."))
    """
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    """
    Uygulama ilk ayağa kalktığında bu fonksiyon çalışır.
    schema.sql dosyasındaki CREATE TABLE komutlarını çalıştırıp
    tablolar yoksa oluşturur. Tablo zaten varsa "IF NOT EXISTS"
    sayesinde hata vermez, sessizce geçer.
    """
    conn = get_connection()
    with open(SCHEMA_PATH, "r", encoding="utf-8") as f:
        conn.executescript(f.read())
    conn.commit()
    conn.close()