import sqlite3

conn = sqlite3.connect("kitapkomsu.db")
conn.execute("""
CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    actor_name TEXT,
    initials TEXT,
    message TEXT NOT NULL,
    type TEXT NOT NULL,
    related_conversation_id INTEGER REFERENCES conversations(id),
    related_book_id INTEGER REFERENCES books(id),
    read INTEGER DEFAULT 0,
    created_at INTEGER DEFAULT (strftime('%s','now') * 1000)
)
""")
conn.commit()
conn.close()
print("notifications tablosu eklendi.")