import json
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException

from app.db.database import get_connection
from app.models.schemas import ConversationCreate, ConversationOut, MessageCreate, MessageOut,DeliveryDateCreate, LocationCreate, RatingCreate, ConversationHistoryOut
from app.middleware.auth import get_current_user

TURKISH_MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]


def turkish_date(ms: int) -> str:
    dt = datetime.fromtimestamp(ms / 1000)
    return f"{dt.day} {TURKISH_MONTHS[dt.month - 1]}"
def compute_initials(name: str) -> str:
    return "".join(w[0] for w in name.split() if w)[:2].upper() if name else "?"


NOTIF_TYPE_SETTING_MAP = {
    "loan_request": "notif_loan_requests",
    "delivery_today": "notif_return_reminders",
    "delivery_soon": "notif_return_reminders",
    "rating": "notif_ratings",
    "status": "notif_messages",
}


def add_notification(cursor, user_id, actor_name, message, notif_type, conversation_id=None, book_id=None):
    setting_column = NOTIF_TYPE_SETTING_MAP.get(notif_type)
    if setting_column:
        settings_row = cursor.execute(
            f"SELECT {setting_column} FROM user_settings WHERE user_id = %s", (user_id,)
        ).fetchone()
        # user_settings satırı yoksa (hiç ayar kaydedilmemişse) varsayılan olarak bildirim gönderilir
        if settings_row is not None and settings_row[setting_column] == 0:
            return

    cursor.execute(
        """
        INSERT INTO notifications (user_id, actor_name, initials, message, type, related_conversation_id, related_book_id)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
        """,
        (user_id, actor_name, compute_initials(actor_name), message, notif_type, conversation_id, book_id),
    )


def notify_conversation_participants(cursor, conversation_id, owner_id, owner_name, requester_id, requester_name, owner_message, requester_message, notif_type, book_id=None, actor_id=None):
    if actor_id != owner_id:
        add_notification(cursor, owner_id, requester_name, owner_message, notif_type, conversation_id, book_id)
    if actor_id != requester_id:
        add_notification(cursor, requester_id, owner_name, requester_message, notif_type, conversation_id, book_id)


def get_participant_names(cursor, conv):
    owner = cursor.execute("SELECT name FROM users WHERE id = %s", (conv["owner_id"],)).fetchone()
    requester = cursor.execute("SELECT name FROM users WHERE id = %s", (conv["requester_id"],)).fetchone()
    book_title = None
    if conv["book_id"]:
        book = cursor.execute("SELECT title FROM books WHERE id = %s", (conv["book_id"],)).fetchone()
        book_title = book["title"] if book else None
    return (owner["name"] if owner else "Kullanıcı"), (requester["name"] if requester else "Kullanıcı"), book_title

def parse_turkish_date_label(label: str):
    """'15 Ağustos, 15:00' gibi serbest metinden gün/ay çıkarır, mevcut yılı varsayar."""
    if not label:
        return None
    try:
        first_part = label.split(",")[0].strip()
        tokens = first_part.split()
        if len(tokens) < 2:
            return None
        day = int(tokens[0])
        month_map = {m.lower(): i + 1 for i, m in enumerate(TURKISH_MONTHS)}
        month = month_map.get(tokens[1].strip().lower())
        if not month:
            return None
        return datetime(datetime.now().year, month, day)
    except (ValueError, IndexError):
        return None


def generate_delivery_reminders(cursor, user_id):
    """Teslim tarihi yaklaşan/bugün olan 'planned' konuşmalar için bildirim üretir (panel her açıldığında kontrol edilir)."""
    today = datetime.now().date()
    today_start_ms = int(datetime.combine(today, datetime.min.time()).timestamp() * 1000)

    rows = cursor.execute(
        "SELECT * FROM conversations WHERE owner_id = %s AND status = 'planned'", (user_id,)
    ).fetchall()

    for conv in rows:
        msg = cursor.execute(
            "SELECT extra_data FROM messages WHERE conversation_id = %s AND type = 'delivery_date' ORDER BY id DESC LIMIT 1",
            (conv["id"],),
        ).fetchone()
        if not msg or not msg["extra_data"]:
            continue

        target_date = parse_turkish_date_label(json.loads(msg["extra_data"]).get("dateLabel"))
        if not target_date:
            continue

        days_left = (target_date.date() - today).days
        if days_left not in (0, 2):
            continue

        reminder_type = "delivery_today" if days_left == 0 else "delivery_soon"

        already_sent = cursor.execute(
            "SELECT id FROM notifications WHERE related_conversation_id = %s AND type = %s AND created_at >= %s",
            (conv["id"], reminder_type, today_start_ms),
        ).fetchone()
        if already_sent:
            continue

        book_row = cursor.execute("SELECT title FROM books WHERE id = %s", (conv["book_id"],)).fetchone()
        book_title = book_row["title"] if book_row else "kitap"
        message = "Bugün teslim etmen gerekiyor." if days_left == 0 else "Teslim etmene 2 gün kaldı."

        add_notification(cursor, user_id, "Teslim Hatırlatması", f"'{book_title}' - {message}", reminder_type, conv["id"], conv["book_id"])
        
router = APIRouter(prefix="/api/conversations", tags=["conversations"])


def row_to_conversation(row, current_user_id=None) -> dict:
    unread_count = 0
    if current_user_id is not None:
        if current_user_id == row["owner_id"]:
            unread_count = row["unread_owner"] or 0
        elif current_user_id == row["requester_id"]:
            unread_count = row["unread_requester"] or 0

    return {
        "id": row["id"],
        "book_id": row["book_id"],
        "book_title": row["book_title"],
        "owner_id": row["owner_id"],
        "owner_name": row["owner_name"],
        "requester_id": row["requester_id"],
        "requester_name": row["requester_name"],
        "status": row["status"],
        "last_message": row["last_message"],
        "unread_count": unread_count,
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def row_to_message(row) -> dict:
    extra = json.loads(row["extra_data"]) if row["extra_data"] else None
    return {
        "id": row["id"],
        "conversation_id": row["conversation_id"],
        "sender_id": row["sender_id"],
        "type": row["type"],
        "text": row["text"],
        "extra_data": extra,
        "created_at": row["created_at"],
    }


CONVERSATION_LIST_QUERY = """
    SELECT
        c.*,
        b.title AS book_title,
        owner.name AS owner_name,
        requester.name AS requester_name,
        (SELECT text FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) AS last_message
    FROM conversations c
    LEFT JOIN books b ON c.book_id = b.id
    JOIN users owner ON c.owner_id = owner.id
    JOIN users requester ON c.requester_id = requester.id
"""


@router.get("", response_model=list[ConversationOut])
def list_my_conversations(current_user: dict = Depends(get_current_user)):
    """Kullanıcının sahip ya da istekçi olduğu, kendi tarafından gizlenmemiş konuşmaları döner."""
    conn = get_connection()
    rows = conn.execute(
        CONVERSATION_LIST_QUERY + """
        WHERE (c.owner_id = %s AND c.hidden_by_owner = 0)
           OR (c.requester_id = %s AND c.hidden_by_requester = 0)
        ORDER BY c.updated_at DESC
        """,
        (current_user["id"], current_user["id"]),
    ).fetchall()
    conn.close()
    return [row_to_conversation(r, current_user["id"]) for r in rows]

@router.get("/history", response_model=ConversationHistoryOut)
def get_conversation_history(current_user: dict = Depends(get_current_user)):
    """Tamamlanmış konuşmalardan 'Verdiğim Ödünçler' ve 'Aldığım Ödünçler' listelerini üretir."""
    conn = get_connection()
    cursor = conn.cursor()

    def get_delivery_label(conv_id):
        msg = cursor.execute(
            "SELECT extra_data FROM messages WHERE conversation_id = %s AND type = 'delivery_date' ORDER BY id DESC LIMIT 1",
            (conv_id,),
        ).fetchone()
        if msg and msg["extra_data"]:
            return json.loads(msg["extra_data"]).get("dateLabel")
        return None

    def get_rating(conv_id, rater_id):
        msg = cursor.execute(
            "SELECT extra_data FROM messages WHERE conversation_id = %s AND type = 'rating' AND sender_id = %s ORDER BY id DESC LIMIT 1",
            (conv_id, rater_id),
        ).fetchone()
        if msg and msg["extra_data"]:
            return json.loads(msg["extra_data"]).get("rating")
        return None

    given_rows = cursor.execute(
        CONVERSATION_LIST_QUERY + " WHERE c.owner_id = %s AND c.status = 'completed' ORDER BY c.updated_at DESC",
        (current_user["id"],),
    ).fetchall()

    loans = []
    for row in given_rows:
        loans.append({
            "id": row["id"],
            "title": row["book_title"] or "Silinmiş kitap",
            "person": row["requester_name"],
            "date": get_delivery_label(row["id"]) or turkish_date(row["created_at"]),
            "return_date": turkish_date(row["updated_at"]),
            "status": "returned",
            "rating": get_rating(row["id"], row["requester_id"]),
            "comment": None,
        })

    borrowed_rows = cursor.execute(
        CONVERSATION_LIST_QUERY + " WHERE c.requester_id = %s AND c.status = 'completed' ORDER BY c.updated_at DESC",
        (current_user["id"],),
    ).fetchall()

    borrowed = []
    for row in borrowed_rows:
        book_row = None
        if row["book_id"]:
            book_row = cursor.execute("SELECT author, color FROM books WHERE id = %s", (row["book_id"],)).fetchone()

        borrowed.append({
            "id": row["id"],
            "title": row["book_title"] or "Silinmiş kitap",
            "author": book_row["author"] if book_row else "",
            "owner": row["owner_name"],
            "date": get_delivery_label(row["id"]) or turkish_date(row["created_at"]),
            "return_date": turkish_date(row["updated_at"]),
            "status": "returned",
            "my_rating": get_rating(row["id"], current_user["id"]),
            "color": book_row["color"] if book_row else "#c9d5e8",
        })

    conn.close()
    return {"loans": loans, "borrowed": borrowed}


@router.post("", response_model=ConversationOut)
def create_conversation(data: ConversationCreate, current_user: dict = Depends(get_current_user)):
    """Bir kitaba ödünç isteği göndererek yeni konuşma başlatır."""
    conn = get_connection()
    cursor = conn.cursor()

    book = cursor.execute("SELECT * FROM books WHERE id = %s", (data.book_id,)).fetchone()
    if not book:
        conn.close()
        raise HTTPException(status_code=404, detail="Kitap bulunamadı.")

    if book["owner_id"] == current_user["id"]:
        conn.close()
        raise HTTPException(status_code=400, detail="Kendi kitabına istek gönderemezsin.")

    existing = cursor.execute(
        """
        SELECT id FROM conversations
        WHERE book_id = %s AND requester_id = %s AND status = 'pending'
        """,
        (data.book_id, current_user["id"]),
    ).fetchone()
    if existing:
        conn.close()
        raise HTTPException(status_code=400, detail="Bu kitap için zaten bekleyen bir isteğin var.")

    new_conv_id = cursor.execute(
        """
        INSERT INTO conversations (book_id, owner_id, requester_id, status)
        VALUES (%s, %s, %s, 'pending')
        RETURNING id
        """,
        (data.book_id, book["owner_id"], current_user["id"]),
    ).fetchone()["id"]
    conn.commit()

    cursor.execute(
        """
        INSERT INTO messages (conversation_id, sender_id, type, text)
        VALUES (%s, %s, 'text', %s)
        """,
        (new_conv_id, current_user["id"], data.initial_message),
    )

    add_system_message(
        cursor, new_conv_id,
        f"📚 {book['title']} için ödünç isteği geldi.",
        "prompt",
        {"action": "respond_request"}
    )
    owner_row = cursor.execute("SELECT name FROM users WHERE id = %s", (book["owner_id"],)).fetchone()
    owner_name = owner_row["name"] if owner_row else "Kullanıcı"
    notify_conversation_participants(
        cursor, new_conv_id,
        book["owner_id"], owner_name, current_user["id"], current_user["name"],
        owner_message=f"'{book['title']}' kitabını ödünç istedi.",
        requester_message=f"'{book['title']}' için ödünç isteğin gönderildi.",
        notif_type="loan_request", book_id=data.book_id, actor_id=current_user["id"],
    )

    conn.commit()

    row = conn.execute(CONVERSATION_LIST_QUERY + " WHERE c.id = %s", (new_conv_id,)).fetchone()
    conn.close()

    return row_to_conversation(row)


@router.get("/{conversation_id}/messages", response_model=list[MessageOut])
def list_messages(conversation_id: int, current_user: dict = Depends(get_current_user)):
    conn = get_connection()

    conv = conn.execute("SELECT * FROM conversations WHERE id = %s", (conversation_id,)).fetchone()
    if not conv:
        conn.close()
        raise HTTPException(status_code=404, detail="Konuşma bulunamadı.")
    if current_user["id"] not in (conv["owner_id"], conv["requester_id"]):
        conn.close()
        raise HTTPException(status_code=403, detail="Bu konuşmaya erişimin yok.")

    rows = conn.execute(
        "SELECT * FROM messages WHERE conversation_id = %s ORDER BY created_at ASC",
        (conversation_id,),
    ).fetchall()
    conn.close()

    return [row_to_message(r) for r in rows]


@router.post("/{conversation_id}/messages", response_model=MessageOut)
def send_message(conversation_id: int, data: MessageCreate, current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()

    conv = cursor.execute("SELECT * FROM conversations WHERE id = %s", (conversation_id,)).fetchone()
    if not conv:
        conn.close()
        raise HTTPException(status_code=404, detail="Konuşma bulunamadı.")
    if current_user["id"] not in (conv["owner_id"], conv["requester_id"]):
        conn.close()
        raise HTTPException(status_code=403, detail="Bu konuşmaya erişimin yok.")

    new_msg_id = cursor.execute(
        """
        INSERT INTO messages (conversation_id, sender_id, type, text)
        VALUES (%s, %s, 'text', %s)
        RETURNING id
        """,
        (conversation_id, current_user["id"], data.text),
    ).fetchone()["id"]

    if current_user["id"] == conv["owner_id"]:
        cursor.execute(
            "UPDATE conversations SET updated_at = (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT, unread_requester = unread_requester + 1 WHERE id = %s",
            (conversation_id,),
        )
    else:
        cursor.execute(
            "UPDATE conversations SET updated_at = (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT, unread_owner = unread_owner + 1 WHERE id = %s",
            (conversation_id,),
        )

    conn.commit()

    row = conn.execute("SELECT * FROM messages WHERE id = %s", (new_msg_id,)).fetchone()
    conn.close()

    return row_to_message(row)
def add_system_message(cursor, conversation_id: int, text: str, msg_type: str = "system", extra_data: dict | None = None):
    cursor.execute(
        """
        INSERT INTO messages (conversation_id, sender_id, type, text, extra_data)
        VALUES (%s, NULL, %s, %s, %s)
        """,
        (conversation_id, msg_type, text, json.dumps(extra_data, ensure_ascii=False) if extra_data else None),
    )


def get_conversation_or_404(cursor, conversation_id: int, current_user_id: int):
    conv = cursor.execute("SELECT * FROM conversations WHERE id = %s", (conversation_id,)).fetchone()
    if not conv:
        raise HTTPException(status_code=404, detail="Konuşma bulunamadı.")
    if current_user_id not in (conv["owner_id"], conv["requester_id"]):
        raise HTTPException(status_code=403, detail="Bu konuşmaya erişimin yok.")
    return conv


def update_status_and_touch(cursor, conversation_id: int, new_status: str):
    cursor.execute(
        "UPDATE conversations SET status = %s, updated_at = (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT WHERE id = %s",
        (new_status, conversation_id),
    )


@router.post("/{conversation_id}/accept", response_model=ConversationOut)
def accept_request(conversation_id: int, current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()

    conv = get_conversation_or_404(cursor, conversation_id, current_user["id"])
    if current_user["id"] != conv["owner_id"]:
        conn.close()
        raise HTTPException(status_code=403, detail="Sadece kitap sahibi kabul edebilir.")
    if conv["status"] != "pending":
        conn.close()
        raise HTTPException(status_code=400, detail="Bu istek zaten yanıtlanmış.")

    update_status_and_touch(cursor, conversation_id, "planned")
    add_system_message(cursor, conversation_id, "İstek kabul edildi.")
    add_system_message(cursor, conversation_id, "📅 Teslim tarihi belirle", "prompt", {"action": "set_delivery_date"})

    if conv["book_id"]:
        cursor.execute("UPDATE books SET borrow_count = borrow_count + 1 WHERE id = %s", (conv["book_id"],))

    owner_name, requester_name, book_title = get_participant_names(cursor, conv)
    notify_conversation_participants(
        cursor, conversation_id, conv["owner_id"], owner_name, conv["requester_id"], requester_name,
        owner_message=f"'{book_title}' isteğini kabul ettin.",
        requester_message=f"'{book_title}' isteğin kabul edildi.",
        notif_type="status", book_id=conv["book_id"], actor_id=current_user["id"],
    )
    conn.commit()

    row = conn.execute(CONVERSATION_LIST_QUERY + " WHERE c.id = %s", (conversation_id,)).fetchone()
    conn.close()
    return row_to_conversation(row)


@router.post("/{conversation_id}/reject", response_model=ConversationOut)
def reject_request(conversation_id: int, current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()

    conv = get_conversation_or_404(cursor, conversation_id, current_user["id"])
    if current_user["id"] != conv["owner_id"]:
        conn.close()
        raise HTTPException(status_code=403, detail="Sadece kitap sahibi reddedebilir.")
    if conv["status"] != "pending":
        conn.close()
        raise HTTPException(status_code=400, detail="Bu istek zaten yanıtlanmış.")

    update_status_and_touch(cursor, conversation_id, "rejected")
    add_system_message(cursor, conversation_id, "İstek reddedildi.")

    owner_name, requester_name, book_title = get_participant_names(cursor, conv)
    notify_conversation_participants(
        cursor, conversation_id, conv["owner_id"], owner_name, conv["requester_id"], requester_name,
        owner_message=f"'{book_title}' isteğini reddettin.",
        requester_message=f"'{book_title}' isteğin reddedildi.",
        notif_type="status", book_id=conv["book_id"], actor_id=current_user["id"],
    )
    conn.commit()

    row = conn.execute(CONVERSATION_LIST_QUERY + " WHERE c.id = %s", (conversation_id,)).fetchone()
    conn.close()
    return row_to_conversation(row)

@router.post("/{conversation_id}/hide")
def hide_conversation(conversation_id: int, current_user: dict = Depends(get_current_user)):
    """Konuşmayı sadece bu kullanıcının kendi listesinden gizler, karşı taraf hâlâ görebilir."""
    conn = get_connection()
    cursor = conn.cursor()

    conv = get_conversation_or_404(cursor, conversation_id, current_user["id"])

    if current_user["id"] == conv["owner_id"]:
        cursor.execute("UPDATE conversations SET hidden_by_owner = 1 WHERE id = %s", (conversation_id,))
    else:
        cursor.execute("UPDATE conversations SET hidden_by_requester = 1 WHERE id = %s", (conversation_id,))

    conn.commit()
    conn.close()
    return {"success": True}


@router.post("/{conversation_id}/delivery-date", response_model=MessageOut)
def set_delivery_date(conversation_id: int, data: DeliveryDateCreate, current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()

    conv = get_conversation_or_404(cursor, conversation_id, current_user["id"])
    if conv["status"] != "planned":
        conn.close()
        raise HTTPException(status_code=400, detail="Teslim tarihi şu an belirlenemez.")

    add_system_message(cursor, conversation_id, f"📅 Teslim tarihi: {data.date_label}", "delivery_date", {"dateLabel": data.date_label})
    add_system_message(cursor, conversation_id, "📍 Artık buluşma konumunu paylaşabilirsin.", "system")
    cursor.execute("UPDATE conversations SET updated_at = (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT WHERE id = %s", (conversation_id,))

    owner_name, requester_name, book_title = get_participant_names(cursor, conv)
    msg = f"'{book_title}' için teslim tarihi belirlendi: {data.date_label}"
    notify_conversation_participants(
        cursor, conversation_id, conv["owner_id"], owner_name, conv["requester_id"], requester_name,
        owner_message=msg, requester_message=msg, notif_type="status", book_id=conv["book_id"], actor_id=current_user["id"],
    )
    conn.commit()

    row = conn.execute("SELECT * FROM messages WHERE conversation_id = %s AND type = 'delivery_date' ORDER BY id DESC LIMIT 1", (conversation_id,)).fetchone()
    conn.close()
    return row_to_message(row)


@router.post("/{conversation_id}/location", response_model=MessageOut)
def share_location(conversation_id: int, data: LocationCreate, current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()

    conv = get_conversation_or_404(cursor, conversation_id, current_user["id"])

    new_msg_id = cursor.execute(
        """
        INSERT INTO messages (conversation_id, sender_id, type, text, extra_data)
        VALUES (%s, %s, 'location', %s, %s)
        RETURNING id
        """,
        (conversation_id, current_user["id"], "📍 Konum paylaşıldı", json.dumps({"lat": data.lat, "lon": data.lon})),
    ).fetchone()["id"]

    if conv["status"] == "planned":
        add_system_message(
            cursor, conversation_id,
            "📦 Kitap Teslim Edildi",
            "prompt",
            {"action": "mark_delivered"}
        )

    cursor.execute("UPDATE conversations SET updated_at = (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT WHERE id = %s", (conversation_id,))
    conn.commit()

    row = conn.execute("SELECT * FROM messages WHERE id = %s", (new_msg_id,)).fetchone()
    conn.close()
    return row_to_message(row)


@router.post("/{conversation_id}/mark-delivered", response_model=ConversationOut)
def mark_delivered(conversation_id: int, current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()

    conv = get_conversation_or_404(cursor, conversation_id, current_user["id"])
    if conv["status"] != "planned":
        conn.close()
        raise HTTPException(status_code=400, detail="Kitap şu an teslim edilmiş olarak işaretlenemez.")

    update_status_and_touch(cursor, conversation_id, "delivered")
    add_system_message(cursor, conversation_id, "📦 Kitap teslim edildi.")
    add_system_message(cursor, conversation_id, "🔁 İade Sürecini Başlat", "prompt", {"action": "start_return"})

    owner_name, requester_name, book_title = get_participant_names(cursor, conv)
    msg = f"'{book_title}' teslim edildi olarak işaretlendi."
    notify_conversation_participants(
        cursor, conversation_id, conv["owner_id"], owner_name, conv["requester_id"], requester_name,
        owner_message=msg, requester_message=msg, notif_type="status", book_id=conv["book_id"],actor_id=current_user["id"]
    )
    conn.commit()

    row = conn.execute(CONVERSATION_LIST_QUERY + " WHERE c.id = %s", (conversation_id,)).fetchone()
    conn.close()
    return row_to_conversation(row)


@router.post("/{conversation_id}/start-return", response_model=ConversationOut)
def start_return(conversation_id: int, current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()

    conv = get_conversation_or_404(cursor, conversation_id, current_user["id"])
    if conv["status"] != "delivered":
        conn.close()
        raise HTTPException(status_code=400, detail="İade süreci şu an başlatılamaz.")

    update_status_and_touch(cursor, conversation_id, "returning")
    add_system_message(cursor, conversation_id, "İade süreci başladı.")
    add_system_message(cursor, conversation_id, "✅ İadeyi Tamamla", "prompt", {"action": "complete_return"})

    owner_name, requester_name, book_title = get_participant_names(cursor, conv)
    msg = f"'{book_title}' için iade süreci başladı."
    notify_conversation_participants(
        cursor, conversation_id, conv["owner_id"], owner_name, conv["requester_id"], requester_name,
        owner_message=msg, requester_message=msg, notif_type="status", book_id=conv["book_id"],actor_id=current_user["id"]
    )
    conn.commit()

    row = conn.execute(CONVERSATION_LIST_QUERY + " WHERE c.id = %s", (conversation_id,)).fetchone()
    conn.close()
    return row_to_conversation(row)


@router.post("/{conversation_id}/complete-return", response_model=ConversationOut)
def complete_return(conversation_id: int, current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()

    conv = get_conversation_or_404(cursor, conversation_id, current_user["id"])
    if conv["status"] != "returning":
        conn.close()
        raise HTTPException(status_code=400, detail="İade şu an tamamlanamaz.")

    update_status_and_touch(cursor, conversation_id, "completed")
    add_system_message(cursor, conversation_id, "İşlem tamamlandı. Şimdi birbirinizi puanlayabilirsiniz.")
    add_system_message(cursor, conversation_id, "⭐ Puan Ver", "prompt", {"action": "rate_person"})

    owner_name, requester_name, book_title = get_participant_names(cursor, conv)
    msg = f"'{book_title}' işlemi tamamlandı."
    notify_conversation_participants(
        cursor, conversation_id, conv["owner_id"], owner_name, conv["requester_id"], requester_name,
        owner_message=msg, requester_message=msg, notif_type="status", book_id=conv["book_id"],actor_id=current_user["id"]
    )
    conn.commit()

    row = conn.execute(CONVERSATION_LIST_QUERY + " WHERE c.id = %s", (conversation_id,)).fetchone()
    conn.close()
    return row_to_conversation(row)


@router.post("/{conversation_id}/rate", response_model=MessageOut)
def rate_person(conversation_id: int, data: RatingCreate, current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()

    conv = get_conversation_or_404(cursor, conversation_id, current_user["id"])
    if conv["status"] != "completed":
        conn.close()
        raise HTTPException(status_code=400, detail="Puanlama şu an yapılamaz.")

    other_person_id = conv["owner_id"] if current_user["id"] == conv["requester_id"] else conv["requester_id"]
    other_person = cursor.execute("SELECT name FROM users WHERE id = %s", (other_person_id,)).fetchone()

    new_msg_id = cursor.execute(
        """
        INSERT INTO messages (conversation_id, sender_id, type, text, extra_data)
        VALUES (%s, %s, 'rating', %s, %s)
        RETURNING id
        """,
        (conversation_id, current_user["id"], f"⭐ {other_person['name']}'a {data.rating} yıldız verdin.", json.dumps({"rating": data.rating, "targetUserId": other_person_id})),
    ).fetchone()["id"]
    cursor.execute("UPDATE conversations SET updated_at = (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT WHERE id = %s", (conversation_id,))

    add_notification(
        cursor, other_person_id, current_user["name"],
        f"{current_user['name']} sana {data.rating} yıldız verdi.",
        "rating", conversation_id, conv["book_id"],
    )

    conn.commit()

    row = conn.execute("SELECT * FROM messages WHERE id = %s", (new_msg_id,)).fetchone()
    conn.close()
    return row_to_message(row)

@router.post("/{conversation_id}/mark-read")
def mark_read(conversation_id: int, current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()

    conv = get_conversation_or_404(cursor, conversation_id, current_user["id"])

    if current_user["id"] == conv["owner_id"]:
        cursor.execute("UPDATE conversations SET unread_owner = 0 WHERE id = %s", (conversation_id,))
    else:
        cursor.execute("UPDATE conversations SET unread_requester = 0 WHERE id = %s", (conversation_id,))

    conn.commit()
    conn.close()
    return {"success": True}