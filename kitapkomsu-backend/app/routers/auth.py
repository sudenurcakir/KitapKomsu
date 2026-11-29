import json
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, Depends, Request
from jose import jwt
from passlib.context import CryptContext

from app.db.database import get_connection
from app.middleware import rate_limit
from app.middleware.rate_limit import client_ip, ensure_not_blocked
from app.models.schemas import RegisterRequest, LoginRequest, AuthResponse, UserProfileOut, UserProfileUpdate, PasswordChangeRequest
from app.middleware.auth import get_current_user, JWT_SECRET, JWT_ALGORITHM



router = APIRouter(prefix="/api/auth", tags=["auth"])

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

TOKEN_EXPIRE_DAYS = 7
MIN_PASSWORD_LENGTH = 6


def create_token(user_id: int) -> str:
    expire = datetime.now(timezone.utc) + timedelta(days=TOKEN_EXPIRE_DAYS)
    payload = {"sub": str(user_id), "exp": expire}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


@router.post("/register", response_model=AuthResponse)
def register(data: RegisterRequest):
    if len(data.password) < MIN_PASSWORD_LENGTH:
        raise HTTPException(status_code=400, detail=f"Şifre en az {MIN_PASSWORD_LENGTH} karakter olmalı.")

    conn = get_connection()
    cursor = conn.cursor()

    existing = cursor.execute(
        "SELECT id FROM users WHERE email = %s", (data.email,)
    ).fetchone()

    if existing:
        conn.close()
        raise HTTPException(status_code=400, detail="Bu e-posta zaten kayıtlı.")

    password_hash = pwd_context.hash(data.password)
    avatar_seed = "".join(part[0] for part in data.name.split() if part)[:2].upper()

    new_user_id = cursor.execute(
        """
        INSERT INTO users (name, email, password_hash, avatar_seed)
        VALUES (%s, %s, %s, %s)
        RETURNING id
        """,
        (data.name, data.email, password_hash, avatar_seed),
    ).fetchone()["id"]
    conn.commit()
    conn.close()

    token = create_token(new_user_id)
    return AuthResponse(success=True, token=token)


@router.post("/login", response_model=AuthResponse)
def login(data: LoginRequest, request: Request):
    email_key = data.email.strip().lower()
    ip_key = client_ip(request)
    ensure_not_blocked((rate_limit.per_email, email_key), (rate_limit.per_ip, ip_key))

    conn = get_connection()
    cursor = conn.cursor()

    user = cursor.execute(
        "SELECT id, password_hash FROM users WHERE email = %s", (data.email,)
    ).fetchone()
    conn.close()

    if not user or not pwd_context.verify(data.password, user["password_hash"]):
        rate_limit.per_email.record_failure(email_key)
        rate_limit.per_ip.record_failure(ip_key)
        raise HTTPException(status_code=401, detail="E-posta veya şifre hatalı.")

    rate_limit.per_email.reset(email_key)
    token = create_token(user["id"])
    return AuthResponse(success=True, token=token)

def row_to_profile(row) -> dict:
    genres = json.loads(row["genres"]) if row["genres"] else []
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "city": row["city"],
        "district": row["district"],
        "bio": row["bio"],
        "avatar_seed": row["avatar_seed"],
        "genres": genres,
        "created_at": row.get("created_at"),
    }


@router.get("/me", response_model=UserProfileOut)
def get_me(current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    row = conn.execute("SELECT * FROM users WHERE id = %s", (current_user["id"],)).fetchone()
    conn.close()
    return row_to_profile(row)


@router.put("/me", response_model=UserProfileOut)
def update_me(data: UserProfileUpdate, current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()

    updates = data.model_dump(exclude_unset=True)
    if not updates:
        conn.close()
        raise HTTPException(status_code=400, detail="Güncellenecek alan gönderilmedi.")

    # genres bir liste, veritabanına JSON string olarak yazıyoruz
    if "genres" in updates:
        updates["genres"] = json.dumps(updates["genres"], ensure_ascii=False)

    # avatar_seed'i isim değiştiyse otomatik güncelle
    if "name" in updates:
        updates["avatar_seed"] = "".join(part[0] for part in updates["name"].split() if part)[:2].upper()

    set_clause = ", ".join(f"{key} = %s" for key in updates.keys())
    values = list(updates.values()) + [current_user["id"]]

    cursor.execute(f"UPDATE users SET {set_clause} WHERE id = %s", values)
    conn.commit()

    row = conn.execute("SELECT * FROM users WHERE id = %s", (current_user["id"],)).fetchone()
    conn.close()

    return row_to_profile(row)
@router.delete("/me")
def delete_me(current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    cursor = conn.cursor()
    uid = current_user["id"]

    # PostgreSQL yabancı anahtarları denetlediği için silme sırası önemli:
    # önce başka tablolara referans veren satırlar, en son kullanıcının kendisi.
    my_convs = "SELECT id FROM conversations WHERE owner_id = %s OR requester_id = %s"
    my_books = "SELECT id FROM books WHERE owner_id = %s"

    cursor.execute(
        f"""DELETE FROM notifications
            WHERE user_id = %s
               OR related_conversation_id IN ({my_convs})
               OR related_book_id IN ({my_books})""",
        (uid, uid, uid, uid),
    )
    cursor.execute(
        f"DELETE FROM messages WHERE conversation_id IN ({my_convs}) OR sender_id = %s",
        (uid, uid, uid),
    )
    # Kullanıcının kitaplarına başkalarının açtığı sohbetler de owner_id = uid olduğu için burada silinir
    cursor.execute("DELETE FROM conversations WHERE owner_id = %s OR requester_id = %s", (uid, uid))
    cursor.execute(
        f"DELETE FROM favorites WHERE user_id = %s OR book_id IN ({my_books})",
        (uid, uid),
    )
    cursor.execute("DELETE FROM user_settings WHERE user_id = %s", (uid,))
    cursor.execute("DELETE FROM books WHERE owner_id = %s", (uid,))
    cursor.execute("DELETE FROM users WHERE id = %s", (uid,))

    conn.commit()
    conn.close()
    return {"success": True}

@router.post("/change-password")
def change_password(data: PasswordChangeRequest, current_user: dict = Depends(get_current_user)):
    """Giriş yapmış kullanıcı, mevcut şifresini doğrulayarak şifresini değiştirir."""
    if len(data.new_password) < MIN_PASSWORD_LENGTH:
        raise HTTPException(status_code=400, detail=f"Yeni şifre en az {MIN_PASSWORD_LENGTH} karakter olmalı.")

    # Çalınmış bir oturumla mevcut şifre tahmin edilmesin
    user_key = str(current_user["id"])
    ensure_not_blocked((rate_limit.per_user, user_key))

    conn = get_connection()
    cursor = conn.cursor()

    user = cursor.execute(
        "SELECT password_hash FROM users WHERE id = %s", (current_user["id"],)
    ).fetchone()

    if not user or not pwd_context.verify(data.current_password, user["password_hash"]):
        conn.close()
        rate_limit.per_user.record_failure(user_key)
        raise HTTPException(status_code=400, detail="Mevcut şifre hatalı.")

    rate_limit.per_user.reset(user_key)

    cursor.execute(
        "UPDATE users SET password_hash = %s WHERE id = %s",
        (pwd_context.hash(data.new_password), current_user["id"]),
    )
    conn.commit()
    conn.close()
    return {"success": True}