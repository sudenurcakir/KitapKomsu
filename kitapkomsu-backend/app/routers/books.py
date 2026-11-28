from fastapi import APIRouter, Depends, HTTPException

from app.db.database import get_connection
from app.models.schemas import BookCreate, BookOut
from app.middleware.auth import get_current_user, get_current_user_optional

router = APIRouter(prefix="/api/books", tags=["books"])

# Kitap sorgularının ortak başı: sahibin gizlilik ayarlarını da getirir
# (ayar satırı hiç oluşmamışsa varsayılan "açık" kabul edilir).
BOOK_SELECT = """
    SELECT books.*, users.name AS owner_name,
           COALESCE(s.privacy_share_location, 1) AS owner_share_location,
           COALESCE(s.privacy_show_distance, 1) AS owner_show_distance
    FROM books
    JOIN users ON books.owner_id = users.id
    LEFT JOIN user_settings s ON s.user_id = books.owner_id
"""

# Başkalarına gönderilen konum bu büyüklükte bir ızgaraya yuvarlanır (~500 m),
# böylece kitabın (çoğu zaman kişinin evinin) tam yeri açığa çıkmaz.
LOCATION_GRID_DEG = 0.005


def _approximate(coordinate: float) -> float:
    return round(round(coordinate / LOCATION_GRID_DEG) * LOCATION_GRID_DEG, 6)


def row_to_book_out(row, favorited_ids: set[int] | None = None, viewer_id: int | None = None) -> dict:
    lat, lon = row["lat"], row["lon"]
    is_owner = viewer_id is not None and viewer_id == row["owner_id"]
    show_distance = True

    if not is_owner:
        if not row["owner_share_location"] or lat is None or lon is None:
            lat = lon = None
        else:
            lat, lon = _approximate(lat), _approximate(lon)
        show_distance = bool(row["owner_show_distance"]) and lat is not None

    return {
        "id": row["id"],
        "title": row["title"],
        "author": row["author"],
        "category": row["category"],
        "owner_id": row["owner_id"],
        "owner_name": row["owner_name"],
        "location": row["location"],
        "lat": lat,
        "lon": lon,
        "show_distance": show_distance,
        "description": row["description"],
        "color": row["color"],
        "is_available": bool(row["is_available"]),
        "cover": row["cover"],
        "rating": row["rating"],
        "view_count": row["view_count"],
        "favorite_count": row["favorite_count"],
        "borrow_count": row["borrow_count"],
        "created_at": row["created_at"],
        "is_favorite": bool(favorited_ids and row["id"] in favorited_ids),
    }


@router.get("", response_model=list[BookOut])
def list_books(current_user: dict | None = Depends(get_current_user_optional)):
    """
    Herkese açık: giriş yapmamış biri de kitapları görebilmeli
    (Discover sayfası herkese açık), bu yüzden get_current_user_optional
    kullanıyoruz — giriş yapılmışsa favori bilgisini de ekliyoruz.
    """
    conn = get_connection()
    rows = conn.execute(BOOK_SELECT + " ORDER BY books.created_at DESC").fetchall()

    favorited_ids = set()
    if current_user:
        fav_rows = conn.execute(
            "SELECT book_id FROM favorites WHERE user_id = %s", (current_user["id"],)
        ).fetchall()
        favorited_ids = {r["book_id"] for r in fav_rows}

    conn.close()
    viewer_id = current_user["id"] if current_user else None
    return [row_to_book_out(r, favorited_ids, viewer_id) for r in rows]


@router.post("", response_model=BookOut)
def create_book(data: BookCreate, current_user: dict = Depends(get_current_user)):
    """
    Kitap eklemek için giriş yapmış olmak ZORUNLU — bu yüzden
    current_user: dict = Depends(get_current_user) parametresi var.
    Token geçersizse bu fonksiyon hiç çalışmaz, otomatik 401 döner.
    """
    conn = get_connection()
    cursor = conn.cursor()

    new_id = cursor.execute(
        """
        INSERT INTO books (title, author, category, owner_id, location, lat, lon, description, color, cover)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        RETURNING id
        """,
        (
            data.title, data.author, data.category, current_user["id"],
            data.location, data.lat, data.lon, data.description,
            data.color, data.cover,
        ),
    ).fetchone()["id"]
    conn.commit()

    row = conn.execute(BOOK_SELECT + " WHERE books.id = %s", (new_id,)).fetchone()
    conn.close()

    return row_to_book_out(row, viewer_id=current_user["id"])


@router.get("/{book_id}", response_model=BookOut)
def get_book(book_id: int, current_user: dict | None = Depends(get_current_user_optional)):
    conn = get_connection()
    row = conn.execute(BOOK_SELECT + " WHERE books.id = %s", (book_id,)).fetchone()

    favorited_ids = set()
    if current_user and row:
        fav = conn.execute(
            "SELECT id FROM favorites WHERE user_id = %s AND book_id = %s",
            (current_user["id"], book_id),
        ).fetchone()
        if fav:
            favorited_ids = {book_id}

    conn.close()

    if not row:
        raise HTTPException(status_code=404, detail="Kitap bulunamadı.")

    viewer_id = current_user["id"] if current_user else None
    return row_to_book_out(row, favorited_ids, viewer_id)

from app.models.schemas import BookCreate, BookOut, BookUpdate  # üstteki import satırını güncelle



@router.patch("/{book_id}", response_model=BookOut)
def update_book(book_id: int, data: BookUpdate, current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()

    existing = cursor.execute("SELECT * FROM books WHERE id = %s", (book_id,)).fetchone()
    if not existing:
        conn.close()
        raise HTTPException(status_code=404, detail="Kitap bulunamadı.")

    # Sadece gönderilen (None olmayan) alanları güncelliyoruz
    updates = data.model_dump(exclude_unset=True)
    # Veritabanında is_available 0/1 tutuluyor; PostgreSQL true/false'u tam sayı sütununa yazmaz
    updates = {key: int(value) if isinstance(value, bool) else value for key, value in updates.items()}
    if not updates:
        conn.close()
        raise HTTPException(status_code=400, detail="Güncellenecek alan gönderilmedi.")

    if existing["owner_id"] != current_user["id"]:
        conn.close()
        raise HTTPException(status_code=403, detail="Bu kitabı değiştirme yetkin yok.")

    set_clause = ", ".join(f"{key} = %s" for key in updates.keys())
    values = list(updates.values()) + [book_id]

    cursor.execute(f"UPDATE books SET {set_clause} WHERE id = %s", values)
    conn.commit()

    row = conn.execute(BOOK_SELECT + " WHERE books.id = %s", (book_id,)).fetchone()
    conn.close()

    return row_to_book_out(row, viewer_id=current_user["id"])

@router.post("/{book_id}/view")
def register_view(book_id: int, current_user: dict | None = Depends(get_current_user_optional)):
    """Kitap detayı açıldığında görüntülenme sayısını sunucuda 1 artırır.
    Sahibinin kendi kitabına bakması sayılmaz."""
    conn = get_connection()
    viewer_id = current_user["id"] if current_user else None
    row = conn.execute(
        """
        UPDATE books SET view_count = COALESCE(view_count, 0) + 1
        WHERE id = %s AND owner_id IS DISTINCT FROM %s
        RETURNING view_count
        """,
        (book_id, viewer_id),
    ).fetchone()
    if row is None:
        row = conn.execute("SELECT view_count FROM books WHERE id = %s", (book_id,)).fetchone()
    conn.commit()
    conn.close()

    if row is None:
        raise HTTPException(status_code=404, detail="Kitap bulunamadı.")
    return {"view_count": row["view_count"] or 0}


@router.post("/{book_id}/favorite", response_model=BookOut)
def toggle_favorite(book_id: int, current_user: dict = Depends(get_current_user)):
    """Kitabı favorilere ekler/çıkarır (aynı endpoint ikisini de yapar)."""
    conn = get_connection()
    cursor = conn.cursor()

    book_row = cursor.execute("SELECT id FROM books WHERE id = %s", (book_id,)).fetchone()
    if not book_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Kitap bulunamadı.")

    existing = cursor.execute(
        "SELECT id FROM favorites WHERE user_id = %s AND book_id = %s",
        (current_user["id"], book_id),
    ).fetchone()

    if existing:
        cursor.execute("DELETE FROM favorites WHERE id = %s", (existing["id"],))
        cursor.execute(
            "UPDATE books SET favorite_count = GREATEST(0, favorite_count - 1) WHERE id = %s", (book_id,)
        )
        now_favorited = False
    else:
        cursor.execute(
            "INSERT INTO favorites (user_id, book_id) VALUES (%s, %s)",
            (current_user["id"], book_id),
        )
        cursor.execute(
            "UPDATE books SET favorite_count = favorite_count + 1 WHERE id = %s", (book_id,)
        )
        now_favorited = True

    conn.commit()

    row = conn.execute(BOOK_SELECT + " WHERE books.id = %s", (book_id,)).fetchone()
    conn.close()

    favorited_ids = {book_id} if now_favorited else set()
    return row_to_book_out(row, favorited_ids, current_user["id"])

@router.delete("/{book_id}")
def delete_book(book_id: int, current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()

    existing = cursor.execute("SELECT * FROM books WHERE id = %s", (book_id,)).fetchone()
    if not existing:
        conn.close()
        raise HTTPException(status_code=404, detail="Kitap bulunamadı.")

    if existing["owner_id"] != current_user["id"]:
        conn.close()
        raise HTTPException(status_code=403, detail="Bu kitabı silme yetkin yok.")

    existing_conversation = cursor.execute(
        "SELECT id FROM conversations WHERE book_id = %s", (book_id,)
    ).fetchone()
    if existing_conversation:
        conn.close()
        raise HTTPException(
            status_code=400,
            detail="Bu kitapla ilgili ödünç geçmişi olduğu için silinemiyor."
        )

    cursor.execute("DELETE FROM favorites WHERE book_id = %s", (book_id,))
    cursor.execute("DELETE FROM books WHERE id = %s", (book_id,))
    conn.commit()
    conn.close()

    return {"success": True}