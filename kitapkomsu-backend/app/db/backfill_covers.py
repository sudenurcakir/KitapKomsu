import sqlite3
import time
import urllib.request
import urllib.parse
import json

DB_PATH = "app/db/kitapkomsu.db"

def fetch_cover(title, author, retries=3):
    query = urllib.parse.quote(f"{title} {author}")
    url = f"https://www.googleapis.com/books/v1/volumes?q={query}&maxResults=1"
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(url, timeout=10) as response:
                data = json.loads(response.read().decode())
            thumbnail = data.get("items", [{}])[0].get("volumeInfo", {}).get("imageLinks", {}).get("thumbnail")
            if thumbnail:
                return thumbnail.replace("http://", "https://")
            return None
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < retries - 1:
                wait = 30 * (attempt + 1)
                print(f"  429 alındı, {wait} saniye bekleniyor...")
                time.sleep(wait)
            else:
                print(f"  Hata: {e}")
                return None
        except Exception as e:
            print(f"  Hata: {e}")
            return None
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
        time.sleep(5)  # Google Books rate limit'e takılmamak için

conn.close()
print("\nTamamlandı.")