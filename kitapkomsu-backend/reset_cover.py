import sqlite3
conn = sqlite3.connect('app/db/kitapkomsu.db')
cur = conn.cursor()
cur.execute("UPDATE books SET cover = NULL WHERE title = 'Martin Eden'")
conn.commit()
print('Sıfırlanan satır:', cur.rowcount)
conn.close()
