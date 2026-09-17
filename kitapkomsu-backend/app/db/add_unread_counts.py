import sqlite3

conn = sqlite3.connect("app/db/kitapkomsu.db")
cursor = conn.cursor()

cursor.execute("ALTER TABLE conversations ADD COLUMN unread_owner INTEGER DEFAULT 0")
cursor.execute("ALTER TABLE conversations ADD COLUMN unread_requester INTEGER DEFAULT 0")

conn.commit()
conn.close()
print("Okunmamış sayaç kolonları eklendi.")