import re
from pydantic import BaseModel, EmailStr, field_validator

_COVER_RE = re.compile(r"^https://[^\s\"'<>]+$")
_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{3,8}$")


class _BookFieldsMixin:
    """Kapak ve renk sayfaya yazıldığı için sadece güvenli değerlere izin veriyoruz."""

    @field_validator("cover", check_fields=False)
    @classmethod
    def _check_cover(cls, v):
        if v is None or v.strip() == "":
            return None  # boş = kapaksız
        v = v.strip()
        if len(v) > 500 or not _COVER_RE.match(v):
            raise ValueError("Kapak, https:// ile başlayan geçerli bir resim adresi olmalı.")
        return v

    @field_validator("color", check_fields=False)
    @classmethod
    def _check_color(cls, v):
        if v is None:
            return v
        if not _COLOR_RE.match(v):
            raise ValueError("Renk #a1b2c3 biçiminde olmalı.")
        return v


class RegisterRequest(BaseModel):
    """
    Kayıt formu bu şekle uymalı. Eğer biri email alanına
    geçersiz bir e-posta yollarsa (örn. "abc") FastAPI otomatik
    olarak hata döner, bizim kod yazmamıza gerek kalmaz.
    """
    name: str
    email: EmailStr
    password: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class AuthResponse(BaseModel):
    """
    Frontend'deki session.js zaten bu formatı bekliyor:
    { success: true, token: "..." } ya da
    { success: false, message: "..." }
    """
    success: bool
    token: str | None = None
    message: str | None = None

class BookCreate(_BookFieldsMixin, BaseModel):
    title: str
    author: str
    category: str | None = None
    location: str | None = None
    lat: float | None = None
    lon: float | None = None
    description: str | None = None
    color: str | None = "#c9d5e8"
    cover: str | None = None


class BookOut(BaseModel):
    id: int
    title: str
    author: str
    category: str | None
    owner_id: int
    owner_name: str
    location: str | None
    lat: float | None
    lon: float | None
    show_distance: bool = True
    description: str | None
    color: str | None
    is_available: bool
    cover: str | None
    rating: int
    view_count: int
    favorite_count: int
    borrow_count: int
    created_at: int
    is_favorite: bool = False

class BookUpdate(_BookFieldsMixin, BaseModel):
    # Hepsi opsiyonel — sadece gönderilen alanlar güncellenecek
    title: str | None = None
    author: str | None = None
    category: str | None = None
    location: str | None = None
    lat: float | None = None
    lon: float | None = None
    description: str | None = None
    color: str | None = None
    cover: str | None = None
    is_available: bool | None = None
    # Sayaçlar (görüntülenme, favori, ödünç) burada yok: onları sadece sunucu artırır.

class UserProfileOut(BaseModel):
    id: int
    name: str
    email: str
    city: str | None
    district: str | None
    bio: str | None
    avatar_seed: str | None
    genres: list[str] = []
    created_at: int | None = None  # kayıt zamanı (ms)


class UserProfileUpdate(BaseModel):
    name: str | None = None
    city: str | None = None
    district: str | None = None
    bio: str | None = None
    genres: list[str] | None = None

class ConversationCreate(BaseModel):
    book_id: int
    initial_message: str


class MessageCreate(BaseModel):
    text: str


class MessageOut(BaseModel):
    id: int
    conversation_id: int
    sender_id: int | None
    type: str
    text: str | None
    extra_data: dict | None
    created_at: int


class ConversationOut(BaseModel):
    id: int
    book_id: int | None
    book_title: str | None
    owner_id: int
    owner_name: str
    requester_id: int
    requester_name: str
    status: str
    last_message: str | None
    unread_count: int = 0
    created_at: int
    updated_at: int

class DeliveryDateCreate(BaseModel):
    date_label: str  # "15 Ağustos, 15:00" gibi hazır metin


class LocationCreate(BaseModel):
    lat: float
    lon: float


class RatingCreate(BaseModel):
    rating: int  # 1-5


class LoanHistoryItem(BaseModel):
    id: int
    title: str
    person: str
    date: str
    return_date: str | None
    status: str
    rating: int | None
    comment: str | None


class BorrowedBookItem(BaseModel):
    id: int
    title: str
    author: str
    owner: str
    date: str
    return_date: str | None
    status: str
    my_rating: int | None
    color: str | None


class ConversationHistoryOut(BaseModel):
    loans: list[LoanHistoryItem]
    borrowed: list[BorrowedBookItem]

class NotificationOut(BaseModel):
    id: int
    actor_name: str | None
    initials: str | None
    message: str
    type: str
    related_conversation_id: int | None
    related_book_id: int | None
    read: bool
    created_at: int

class PasswordChangeRequest(BaseModel):
    current_password: str
    new_password: str