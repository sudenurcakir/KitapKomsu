from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import Optional

from app.db.database import get_connection
from app.middleware.auth import get_current_user

router = APIRouter(prefix="/api/settings", tags=["settings"])


class SettingsUpdate(BaseModel):
    notif_loan_requests: Optional[bool] = None
    notif_return_reminders: Optional[bool] = None
    notif_ratings: Optional[bool] = None
    notif_messages: Optional[bool] = None
    privacy_share_location: Optional[bool] = None
    privacy_show_distance: Optional[bool] = None
    privacy_profile_visibility: Optional[str] = None
    account_language: Optional[str] = None
    account_email_digest: Optional[bool] = None


def row_to_settings(row) -> dict:
    return {
        "notifications": {
            "loanRequests": bool(row["notif_loan_requests"]),
            "returnReminders": bool(row["notif_return_reminders"]),
            "ratings": bool(row["notif_ratings"]),
            "messages": bool(row["notif_messages"]),
        },
        "privacy": {
            "shareLocation": bool(row["privacy_share_location"]),
            "showDistanceToOthers": bool(row["privacy_show_distance"]),
            "profileVisibility": row["privacy_profile_visibility"],
        },
        "account": {
            "language": row["account_language"],
            "emailDigest": bool(row["account_email_digest"]),
        },
    }


@router.get("")
def get_settings(current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()
    row = cursor.execute("SELECT * FROM user_settings WHERE user_id = %s", (current_user["id"],)).fetchone()

    if not row:
        cursor.execute("INSERT INTO user_settings (user_id) VALUES (%s)", (current_user["id"],))
        conn.commit()
        row = cursor.execute("SELECT * FROM user_settings WHERE user_id = %s", (current_user["id"],)).fetchone()

    conn.close()
    return row_to_settings(row)


@router.put("")
def update_settings(data: SettingsUpdate, current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()

    row = cursor.execute("SELECT * FROM user_settings WHERE user_id = %s", (current_user["id"],)).fetchone()
    if not row:
        cursor.execute("INSERT INTO user_settings (user_id) VALUES (%s)", (current_user["id"],))
        conn.commit()

    updates = data.model_dump(exclude_unset=True)
    if updates:
        for key, value in list(updates.items()):
            if isinstance(value, bool):
                updates[key] = 1 if value else 0

        set_clause = ", ".join(f"{key} = %s" for key in updates.keys())
        values = list(updates.values()) + [current_user["id"]]
        cursor.execute(f"UPDATE user_settings SET {set_clause} WHERE user_id = %s", values)
        conn.commit()

    row = cursor.execute("SELECT * FROM user_settings WHERE user_id = %s", (current_user["id"],)).fetchone()
    conn.close()
    return row_to_settings(row)