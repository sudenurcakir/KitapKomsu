"""Kayıt, giriş, profil, şifre değiştirme ve hesap silme."""
from conftest import PASSWORD


def login(client, email, password):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def test_register_and_login(client, make_user):
    user = make_user("Elif Aydın")
    res = login(client, user.email, PASSWORD)
    assert res.status_code == 200
    assert res.json()["token"]

    me = user.get("/api/auth/me").json()
    assert me["name"] == "Elif Aydın"
    assert me["avatar_seed"] == "EA"


def test_register_rejects_duplicate_email(client, make_user):
    user = make_user()
    res = client.post("/api/auth/register", json={"name": "Başka", "email": user.email, "password": PASSWORD})
    assert res.status_code == 400


def test_register_rejects_short_password(client):
    res = client.post("/api/auth/register", json={"name": "Kısa", "email": "kisa-sifre@test.com", "password": "123"})
    assert res.status_code == 400


def test_register_rejects_invalid_email(client):
    res = client.post("/api/auth/register", json={"name": "X", "email": "gecersiz", "password": PASSWORD})
    assert res.status_code == 422


def test_login_with_wrong_password_fails(client, make_user):
    user = make_user()
    assert login(client, user.email, "yanlis-sifre").status_code == 401


def test_protected_endpoints_require_token(client):
    assert client.get("/api/auth/me").status_code in (401, 403)
    assert client.get("/api/conversations").status_code in (401, 403)
    bad = {"Authorization": "Bearer gecersiz.token.degeri"}
    assert client.get("/api/auth/me", headers=bad).status_code == 401


def test_update_profile(make_user):
    user = make_user()
    res = user.put("/api/auth/me", json={"city": "İstanbul", "district": "Kadıköy", "bio": "Okumayı severim."})
    assert res.status_code == 200
    me = user.get("/api/auth/me").json()
    assert (me["city"], me["district"], me["bio"]) == ("İstanbul", "Kadıköy", "Okumayı severim.")


def test_change_password(client, make_user):
    user = make_user()

    wrong = user.post("/api/auth/change-password", json={"current_password": "yanlis", "new_password": "YeniSifre1"})
    assert wrong.status_code == 400

    short = user.post("/api/auth/change-password", json={"current_password": PASSWORD, "new_password": "123"})
    assert short.status_code == 400

    ok = user.post("/api/auth/change-password", json={"current_password": PASSWORD, "new_password": "YeniSifre1"})
    assert ok.status_code == 200
    assert login(client, user.email, PASSWORD).status_code == 401
    assert login(client, user.email, "YeniSifre1").status_code == 200


def test_delete_account_removes_everything(client, make_user):
    owner = make_user("Silinecek Sahip")
    neighbor = make_user("Komşu")
    book = owner.add_book(title="Silinecek Kitap")
    conv = neighbor.post("/api/conversations", json={"book_id": book["id"], "initial_message": "Merhaba"}).json()
    owner.post(f"/api/conversations/{conv['id']}/accept")
    owner.post(f"/api/conversations/{conv['id']}/messages", json={"text": "Selam"})
    neighbor.post(f"/api/books/{book['id']}/favorite")

    assert owner.delete("/api/auth/me").status_code == 200

    assert login(client, owner.email, PASSWORD).status_code == 401
    assert client.get(f"/api/books/{book['id']}").status_code == 404
    assert all(c["id"] != conv["id"] for c in neighbor.get("/api/conversations").json())
