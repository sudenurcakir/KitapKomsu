from fastapi import APIRouter, Depends

from app.db.database import get_connection
from app.middleware.auth import get_current_user

router = APIRouter(prefix="/api/live", tags=["live"])


@router.get("")
def live_status(current_user: dict = Depends(get_current_user)):
    """
    Frontend'in birkaç saniyede bir sorduğu hafif "bir şey değişti mi?" özeti.
    Tam listeleri döndürmez; frontend bu sayılar değiştiğinde ilgili listeyi yeniden çeker.
    """
    uid = current_user["id"]
    conn = get_connection()
    row = conn.execute(
        """
        WITH my_convs AS (
            SELECT id, updated_at,
                   CASE WHEN owner_id = %s THEN unread_owner ELSE unread_requester END AS unread
            FROM conversations
            WHERE (owner_id = %s AND hidden_by_owner = 0)
               OR (requester_id = %s AND hidden_by_requester = 0)
        )
        SELECT
            (SELECT COUNT(*) FROM my_convs)                              AS conv_count,
            (SELECT COALESCE(MAX(updated_at), 0) FROM my_convs)         AS conv_updated,
            (SELECT COALESCE(SUM(unread), 0) FROM my_convs)             AS conv_unread,
            (SELECT COALESCE(MAX(m.id), 0) FROM messages m
                WHERE m.conversation_id IN (SELECT id FROM my_convs))   AS last_message_id,
            (SELECT COUNT(*) FROM notifications WHERE user_id = %s)     AS notif_count,
            (SELECT COALESCE(MAX(id), 0) FROM notifications WHERE user_id = %s) AS notif_last_id,
            (SELECT COUNT(*) FROM notifications WHERE user_id = %s AND read = 0) AS notif_unread
        """,
        (uid, uid, uid, uid, uid, uid),
    ).fetchone()
    conn.close()

    return {
        "conversations": f"{row['conv_count']}:{row['conv_updated']}:{row['conv_unread']}:{row['last_message_id']}",
        "notifications": f"{row['notif_count']}:{row['notif_last_id']}:{row['notif_unread']}",
    }
