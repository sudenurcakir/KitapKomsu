"""Kitap ekleme, listeleme, düzenleme yetkisi, silme, favoriler, görüntülenme sayacı ve doğrulamalar."""
from concurrent.futures import ThreadPoolExecutor

import pytest

COVER = "https://covers.openlibrary.org/b/id/10031512-M.jpg"


def test_add_and_list_book(client, owner):
    book = owner.add_book(title="Kürk Mantolu Madonna", author="Sabahattin Ali", cover=COVER)
    assert book["owner_name"] == "Kitap Sahibi"
    assert book["cover"] == COVER
    assert book["is_available"] is True

    # Giriş yapmamış ziyaretçi de kitapları görebilir
    listed = client.get("/api/books").json()
    assert any(b["id"] == book["id"] for b in listed)


def test_get_missing_book_returns_404(client):
    assert client.get("/api/books/999999999").status_code == 404


def test_only_owner_can_edit(owner, neighbor):
    book = owner.add_book()

    assert neighbor.patch(f"/api/books/{book['id']}", json={"description": "başkası"}).status_code == 403

    res = owner.patch(f"/api/books/{book['id']}", json={"description": "Temiz durumda.", "is_available": False})
    assert res.status_code == 200
    assert res.json()["description"] == "Temiz durumda."
    assert res.json()["is_available"] is False


@pytest.mark.parametrize("field", ["view_count", "favorite_count", "borrow_count", "is_favorite"])
def test_counters_cannot_be_set_by_hand(owner, field):
    """Sayaçları sadece sunucu değiştirir; elle gönderilen değer yok sayılır."""
    book = owner.add_book()
    res = owner.patch(f"/api/books/{book['id']}", json={field: 99999})
    assert res.status_code == 400  # geçerli alan kalmadı
    assert owner.get(f"/api/books/{book['id']}").json().get("view_count", 0) == 0


def test_only_owner_can_delete(client, owner, neighbor):
    book = owner.add_book()
    assert neighbor.delete(f"/api/books/{book['id']}").status_code == 403
    assert owner.delete(f"/api/books/{book['id']}").status_code == 200
    assert client.get(f"/api/books/{book['id']}").status_code == 404


def test_book_with_active_request_cannot_be_deleted(owner, neighbor):
    book = owner.add_book()
    neighbor.post("/api/conversations", json={"book_id": book["id"], "initial_message": "Alabilir miyim?"})
    assert owner.delete(f"/api/books/{book['id']}").status_code == 400


def test_favorite_toggle(owner, neighbor):
    book = owner.add_book()
    on = neighbor.post(f"/api/books/{book['id']}/favorite").json()
    assert (on["is_favorite"], on["favorite_count"]) == (True, 1)
    off = neighbor.post(f"/api/books/{book['id']}/favorite").json()
    assert (off["is_favorite"], off["favorite_count"]) == (False, 0)


def test_view_counter(client, owner, neighbor):
    book = owner.add_book()
    assert neighbor.post(f"/api/books/{book['id']}/view").json()["view_count"] == 1
    assert client.post(f"/api/books/{book['id']}/view").json()["view_count"] == 2   # giriş yapmamış ziyaretçi
    assert owner.post(f"/api/books/{book['id']}/view").json()["view_count"] == 2    # sahibin bakması sayılmaz
    assert client.post("/api/books/999999999/view").status_code == 404


def test_view_counter_does_not_lose_concurrent_views(owner, neighbor):
    book = owner.add_book()
    with ThreadPoolExecutor(max_workers=10) as pool:
        list(pool.map(lambda _: neighbor.post(f"/api/books/{book['id']}/view"), range(10)))
    assert owner.get(f"/api/books/{book['id']}").json()["view_count"] == 10


@pytest.mark.parametrize("cover", [
    'x" onerror="alert(1)',
    "javascript:alert(1)",
    "http://sifresiz-adres.com/kapak.jpg",
])
def test_unsafe_cover_is_rejected(owner, cover):
    """Kapak adresi sayfaya yazıldığı için sadece https adreslerine izin verilir (XSS koruması)."""
    res = owner.post("/api/books", json={"title": "X", "author": "Y", "cover": cover})
    assert res.status_code == 422


def test_unsafe_color_is_rejected(owner):
    res = owner.post("/api/books", json={"title": "X", "author": "Y", "color": 'red;" onclick="x'})
    assert res.status_code == 422


def test_empty_cover_means_no_cover(owner):
    book = owner.add_book(cover=COVER)
    res = owner.patch(f"/api/books/{book['id']}", json={"cover": ""})
    assert res.status_code == 200
    assert res.json()["cover"] is None
