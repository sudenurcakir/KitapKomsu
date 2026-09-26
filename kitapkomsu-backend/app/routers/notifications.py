from fastapi import APIRouter, Depends, HTTPException

from app.db.database import get_connection
from app.models.schemas import NotificationOut
from app.middleware.auth import get_current_user
from app.routers.conversations import generate_delivery_reminders

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


def row_to_notification(row) -> dict:
    return {
        "id": row["id"],
        "actor_name": row["actor_name"],
        "initials": row["initials"],
        "message": row["message"],
        "type": row["type"],
        "related_conversation_id": row["related_conversation_id"],
        "related_book_id": row["related_book_id"],
        "read": bool(row["read"]),
        "created_at": row["created_at"],
    }


@router.get("", response_model=list[NotificationOut])
def list_notifications(current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()

    generate_delivery_reminders(cursor, current_user["id"])
    conn.commit()

    rows = cursor.execute(
        "SELECT * FROM notifications WHERE user_id = %s ORDER BY created_at DESC",
        (current_user["id"],),
    ).fetchall()
    conn.close()
    return [row_to_notification(r) for r in rows]


@router.post("/{notification_id}/read", response_model=NotificationOut)
def mark_notification_read(notification_id: int, current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()

    row = cursor.execute("SELECT * FROM notifications WHERE id = %s", (notification_id,)).fetchone()
    if not row or row["user_id"] != current_user["id"]:
        conn.close()
        raise HTTPException(status_code=404, detail="Bildirim bulunamadı.")

    cursor.execute("UPDATE notifications SET read = 1 WHERE id = %s", (notification_id,))
    conn.commit()

    row = cursor.execute("SELECT * FROM notifications WHERE id = %s", (notification_id,)).fetchone()
    conn.close()
    return row_to_notification(row)


@router.delete("/{notification_id}")
def delete_notification(notification_id: int, current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()

    row = cursor.execute("SELECT * FROM notifications WHERE id = %s", (notification_id,)).fetchone()
    if not row or row["user_id"] != current_user["id"]:
        conn.close()
        raise HTTPException(status_code=404, detail="Bildirim bulunamadı.")

    cursor.execute("DELETE FROM notifications WHERE id = %s", (notification_id,))
    conn.commit()
    conn.close()
    return {"success": True}


@router.post("/clear")
def clear_notifications(current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    conn.execute("DELETE FROM notifications WHERE user_id = %s", (current_user["id"],))
    conn.commit()
    conn.close()
    return {"success": True}