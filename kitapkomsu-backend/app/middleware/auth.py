import os
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError

from app.db.database import get_connection

# Oturum anahtarlarını imzalayan gizli anahtar. Varsayılan değer YOK:
# eksikse herkes sahte oturum üretebileceği için uygulama hiç açılmamalı.
JWT_SECRET = os.getenv("JWT_SECRET")
if not JWT_SECRET or len(JWT_SECRET) < 32:
    raise RuntimeError(
        "JWT_SECRET ortam değişkeni eksik ya da çok kısa (en az 32 karakter olmalı). "
        "Yerelde .env dosyasına, sunucuda ortam değişkenlerine ekleyin."
    )
JWT_ALGORITHM = "HS256"

# HTTPBearer, gelen isteklerde "Authorization: Bearer <token>" header'ını
# otomatik olarak yakalayıp bize verir. Header yoksa kendisi 403 döner.
security = HTTPBearer()


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """
    Bu fonksiyon bir 'dependency' (bağımlılık). Herhangi bir route'a
    parametre olarak eklendiğinde, FastAPI önce bunu çalıştırır.
    Token geçersizse route'un kendi kodu hiç çalışmaz, direkt hata döner.
    """
    token = credentials.credentials

    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = int(payload.get("sub"))
    except (JWTError, TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Geçersiz veya süresi dolmuş oturum. Tekrar giriş yap.",
        )

    conn = get_connection()
    user = conn.execute(
        "SELECT id, name, email, avatar_seed FROM users WHERE id = %s", (user_id,)
    ).fetchone()
    conn.close()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Kullanıcı bulunamadı.",
        )

        # Route fonksiyonuna bu değer geçirilecek — artık "current_user.id" gibi kullanabiliriz
    return dict(user)


security_optional = HTTPBearer(auto_error=False)


def get_current_user_optional(credentials: HTTPAuthorizationCredentials | None = Depends(security_optional)):
    """
    get_current_user ile aynı mantık, ama token yoksa hata fırlatmak yerine
    None döner. Herkese açık ama giriş yapılmışsa ekstra bilgi (örn. is_favorite)
    gösterecek endpoint'ler için kullanılır.
    """
    if credentials is None:
        return None

    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = int(payload.get("sub"))
    except (JWTError, TypeError, ValueError):
        return None

    conn = get_connection()
    user = conn.execute(
        "SELECT id, name, email, avatar_seed FROM users WHERE id = %s", (user_id,)
    ).fetchone()
    conn.close()

    if not user:
        return None

    return dict(user)