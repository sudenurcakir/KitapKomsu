"""Konum gizliliği: başkaları ~500 m'lik yaklaşık konum görür, paylaşım kapalıysa hiç görmez."""
import pytest

EXACT_LAT, EXACT_LON = 40.987613, 29.031477
GRID = 0.005  # ~500 m


def on_grid(value):
    return abs(value / GRID - round(value / GRID)) < 1e-6


def find(books, book_id):
    return next(b for b in books if b["id"] == book_id)


@pytest.fixture
def located_book(owner):
    return owner.add_book(lat=EXACT_LAT, lon=EXACT_LON)


def test_owner_sees_exact_location(owner, located_book):
    mine = find(owner.get("/api/books").json(), located_book["id"])
    assert mine["lat"] == pytest.approx(EXACT_LAT, abs=1e-5)
    assert mine["lon"] == pytest.approx(EXACT_LON, abs=1e-5)


def test_others_see_only_approximate_location(client, neighbor, located_book):
    theirs = find(neighbor.get("/api/books").json(), located_book["id"])
    assert theirs["lat"] != pytest.approx(EXACT_LAT, abs=1e-5)
    assert on_grid(theirs["lat"]) and on_grid(theirs["lon"])
    assert abs(theirs["lat"] - EXACT_LAT) <= GRID / 2 + 1e-9
    assert abs(theirs["lon"] - EXACT_LON) <= GRID / 2 + 1e-9
    assert theirs["show_distance"] is True

    # Giriş yapmamış ziyaretçi ve tek kitap detayı da aynı yaklaşık konumu görür
    anonymous = find(client.get("/api/books").json(), located_book["id"])
    detail = neighbor.get(f"/api/books/{located_book['id']}").json()
    assert (anonymous["lat"], anonymous["lon"]) == (theirs["lat"], theirs["lon"])
    assert (detail["lat"], detail["lon"]) == (theirs["lat"], theirs["lon"])


def test_location_hidden_when_sharing_is_off(client, owner, neighbor, located_book):
    owner.put("/api/settings", json={"privacy_share_location": False})

    theirs = find(neighbor.get("/api/books").json(), located_book["id"])
    assert theirs["lat"] is None and theirs["lon"] is None
    assert theirs["show_distance"] is False
    assert find(client.get("/api/books").json(), located_book["id"])["lat"] is None

    # Sahip kendi kitabının konumunu görmeye devam eder
    assert find(owner.get("/api/books").json(), located_book["id"])["lat"] == pytest.approx(EXACT_LAT, abs=1e-5)


def test_distance_hidden_when_show_distance_is_off(owner, neighbor, located_book):
    owner.put("/api/settings", json={"privacy_show_distance": False})
    theirs = find(neighbor.get("/api/books").json(), located_book["id"])
    assert theirs["lat"] is not None
    assert theirs["show_distance"] is False
