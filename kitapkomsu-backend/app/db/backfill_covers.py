import sqlite3
import time
import urllib.request
import urllib.parse
import json

DB_PATH = "app/db/kitapkomsu.db"

def fetch_cover(title, author):
    query = urllib.parse.quote(f"{title} {author}")
    url = f"https://openlibrary.org/search.json?q={query}&limit=1&fields=cover_i"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "KitapKomsu/1.0"})
        with urllib.request.urlopen(req, timeout=10) as response:
            data = json.loads(response.read().decode())
        docs = data.get("docs", [])
        if docs and docs[0].get("cover_i"):
            cover_id = docs[0]["cover_i"]
            return f"https://covers.openlibrary.org/b/id/{cover_id}-L.jpg"
    except Exception as e:
        print(f"  Hata: {e}")
    return None

conn = sqlite3.connect(DB_PATH)
conn.row_factory = sqlite3.Row
cursor = conn.cursor()

books = cursor.execute(
    "SELECT id, title, author FROM books WHERE cover IS NULL OR cover = ''"
).fetchall()

print(f"{len(books)} kitap için kapak aranacak...\n")

for book in books:
    print(f"Aranıyor: {book['title']} - {book['author']}")
    cover = fetch_cover(book['title'], book['author'])
    if cover:
        cursor.execute("UPDATE books SET cover = ? WHERE id = ?", (cover, book['id']))
        conn.commit()
        print(f"  ✓ Bulundu: {cover}")
    else:
        print(f"  ✗ Kapak bulunamadı")
    time.sleep(0.5)

conn.close()
print("\nTamamlandı.")