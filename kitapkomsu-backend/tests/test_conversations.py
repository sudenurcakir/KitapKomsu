"""Ödünç isteği akışı, mesajlaşma, okunmamış sayaçları, bildirimler ve canlı güncelleme."""
import pytest


@pytest.fixture
def request_conv(owner, neighbor):
    """Komşu, sahibin kitabına ödünç isteği gönderir."""
    book = owner.add_book(title="Ödünç Kitabı")
    res = neighbor.post("/api/conversations", json={"book_id": book["id"], "initial_message": "Merhaba, alabilir miyim?"})
    assert res.status_code == 200, res.text
    return res.json()


def conv_of(user, conv_id):
    return next(c for c in user.get("/api/conversations").json() if c["id"] == conv_id)


def test_cannot_request_own_book(owner):
    book = owner.add_book()
    res = owner.post("/api/conversations", json={"book_id": book["id"], "initial_message": "?"})
    assert res.status_code == 400


def test_cannot_send_duplicate_pending_request(neighbor, request_conv):
    res = neighbor.post("/api/conversations", json={"book_id": request_conv["book_id"], "initial_message": "Tekrar"})
    assert res.status_code == 400


def test_request_creates_conversation_and_notification(owner, neighbor, request_conv):
    assert request_conv["status"] == "pending"
    assert conv_of(owner, request_conv["id"])["requester_name"] == "Komşu Okur"

    notifications = owner.get("/api/notifications").json()
    assert any(n.get("related_conversation_id") == request_conv["id"] or "Ödünç Kitabı" in n["message"] for n in notifications)


def test_only_owner_can_accept_or_reject(neighbor, request_conv):
    assert neighbor.post(f"/api/conversations/{request_conv['id']}/accept").status_code == 403
    assert neighbor.post(f"/api/conversations/{request_conv['id']}/reject").status_code == 403


def test_outsider_cannot_read_or_write(make_user, request_conv):
    outsider = make_user("Yabancı")
    cid = request_conv["id"]
    assert outsider.get(f"/api/conversations/{cid}/messages").status_code == 403
    assert outsider.post(f"/api/conversations/{cid}/messages", json={"text": "Merhaba"}).status_code == 403


def test_reject(owner, request_conv):
    res = owner.post(f"/api/conversations/{request_conv['id']}/reject")
    assert res.json()["status"] == "rejected"
    # Yanıtlanmış istek tekrar yanıtlanamaz
    assert owner.post(f"/api/conversations/{request_conv['id']}/accept").status_code == 400


def test_full_loan_flow(owner, neighbor, request_conv):
    cid = request_conv["id"]

    # Adımlar sırası bozulamaz
    assert owner.post(f"/api/conversations/{cid}/mark-delivered").status_code == 400

    assert owner.post(f"/api/conversations/{cid}/accept").json()["status"] == "planned"
    assert owner.post(f"/api/conversations/{cid}/delivery-date", json={"date_label": "1 Aralık, 19:00"}).status_code == 200
    loc = owner.post(f"/api/conversations/{cid}/location", json={"lat": 40.98, "lon": 29.02})
    assert loc.status_code == 200
    assert owner.post(f"/api/conversations/{cid}/mark-delivered").json()["status"] == "delivered"
    assert neighbor.post(f"/api/conversations/{cid}/start-return").json()["status"] == "returning"

    # Tamamlanmadan puanlanamaz
    assert neighbor.post(f"/api/conversations/{cid}/rate", json={"rating": 5}).status_code == 400

    assert owner.post(f"/api/conversations/{cid}/complete-return").json()["status"] == "completed"
    assert neighbor.post(f"/api/conversations/{cid}/rate", json={"rating": 5}).status_code == 200
    assert owner.post(f"/api/conversations/{cid}/rate", json={"rating": 4}).status_code == 200

    # Ödünç geçmişinde iki tarafta da görünür
    loans = owner.get("/api/conversations/history").json()["loans"]
    borrowed = neighbor.get("/api/conversations/history").json()["borrowed"]
    assert any(item["title"] == "Ödünç Kitabı" for item in loans)
    assert any(item["title"] == "Ödünç Kitabı" for item in borrowed)


def test_messages_and_unread_count(owner, neighbor, request_conv):
    cid = request_conv["id"]
    owner.post(f"/api/conversations/{cid}/accept")
    owner.get(f"/api/conversations/{cid}/messages")
    owner.post(f"/api/conversations/{cid}/mark-read")
    neighbor.post(f"/api/conversations/{cid}/mark-read")

    res = neighbor.post(f"/api/conversations/{cid}/messages", json={"text": "Yarın akşam uygun mu?"})
    assert res.status_code == 200

    assert conv_of(owner, cid)["unread_count"] >= 1
    texts = [m.get("text") for m in owner.get(f"/api/conversations/{cid}/messages").json()]
    assert "Yarın akşam uygun mu?" in texts

    owner.post(f"/api/conversations/{cid}/mark-read")
    assert conv_of(owner, cid)["unread_count"] == 0


def test_hidden_conversation_disappears_only_for_that_user(owner, neighbor, request_conv):
    cid = request_conv["id"]
    owner.post(f"/api/conversations/{cid}/reject")
    assert neighbor.post(f"/api/conversations/{cid}/hide").status_code == 200
    assert all(c["id"] != cid for c in neighbor.get("/api/conversations").json())
    assert any(c["id"] == cid for c in owner.get("/api/conversations").json())


def test_live_status_changes_when_something_happens(owner, neighbor):
    """Arayüz bu özeti birkaç saniyede bir sorar; değişince listeyi yeniden çeker."""
    before = owner.get("/api/live").json()
    assert set(before) == {"conversations", "notifications"}

    book = owner.add_book()
    conv = neighbor.post("/api/conversations", json={"book_id": book["id"], "initial_message": "Merhaba"}).json()
    after_request = owner.get("/api/live").json()
    assert after_request["conversations"] != before["conversations"]
    assert after_request["notifications"] != before["notifications"]

    owner.post(f"/api/conversations/{conv['id']}/accept")
    snapshot = owner.get("/api/live").json()
    neighbor.post(f"/api/conversations/{conv['id']}/messages", json={"text": "Yeni mesaj"})
    assert owner.get("/api/live").json()["conversations"] != snapshot["conversations"]

    # Hiçbir şey olmadıysa özet aynı kalır
    stable = owner.get("/api/live").json()
    assert owner.get("/api/live").json() == stable


def test_notifications_read_and_clear(owner, request_conv):
    notifications = owner.get("/api/notifications").json()
    assert notifications
    first = notifications[0]["id"]

    assert owner.post(f"/api/notifications/{first}/read").json()["read"] is True
    assert owner.delete(f"/api/notifications/{first}").status_code == 200
    assert owner.post("/api/notifications/clear").status_code == 200
    assert owner.get("/api/notifications").json() == []
