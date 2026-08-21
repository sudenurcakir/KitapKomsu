import sqlite3

conn = sqlite3.connect("kitapkomsu.db")
conn.execute("""
CREATE TABLE IF NOT EXISTS favorites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    book_id INTEGER NOT NULL REFERENCES books(id),
    created_at INTEGER DEFAULT (strftime('%s','now') * 1000),
    UNIQUE(user_id, book_id)
)
""")
conn.commit()
conn.close()
print("favorites tablosu eklendi.")