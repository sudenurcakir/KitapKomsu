"""
Ortak test ayarları.

Testler GERÇEK veritabanına yanlışlıkla bağlanmasın diye yalnızca
TEST_DATABASE_URL ortam değişkeni verildiğinde çalışır:

    TEST_DATABASE_URL=postgresql://... pytest

GitHub Actions'ta her çalıştırmada sıfırdan boş bir PostgreSQL açılır
(.github/workflows/tests.yml). Testler mevcut verilere dayanmaz; yalnızca
kendi oluşturdukları kayıtlara bakar ve sonunda bunları siler.
"""
import os
import uuid

import pytest

TEST_DATABASE_URL = os.getenv("TEST_DATABASE_URL")
if not TEST_DATABASE_URL:
    pytest.exit(
        "TEST_DATABASE_URL tanımlı değil. Testler gerçek veritabanına dokunmasın diye "
        "ayrı bir test veritabanı adresi bekler.",
        returncode=4,
    )

# Uygulama içe aktarılmadan önce ortamı ayarla (.env bunları ezmez)
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ.setdefault("JWT_SECRET", "test-" + "x" * 40)
os.environ["FRONTEND_ORIGIN"] = "http://127.0.0.1:5500,https://ornek-site.app"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PASSWORD = "Sifre123!"


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(autouse=True)
def reset_rate_limits():
    """Hatalı giriş sayaçları testler arasında taşınmasın (hepsi aynı 'testclient' adresinden gelir)."""
    from app.middleware import rate_limit
    for limiter in (rate_limit.per_email, rate_limit.per_ip, rate_limit.per_user):
        limiter.clear()
    yield


class User:
    """Testte kullanılan bir kullanıcı: adı, e-postası ve oturum başlığı."""

    def __init__(self, client, name):
        self.client = client
        self.name = name
        self.email = f"test-{uuid.uuid4().hex[:12]}@test.com"
        res = client.post("/api/auth/register", json={"name": name, "email": self.email, "password": PASSWORD})
        assert res.status_code == 200, res.text
        self.token = res.json()["token"]
        self.id = client.get("/api/auth/me", headers=self.headers).json()["id"]

    @property
    def headers(self):
        return {"Authorization": f"Bearer {self.token}"}

    # Kısa yollar
    def get(self, path, **kw):
        return self.client.get(path, headers=self.headers, **kw)

    def post(self, path, json=None, **kw):
        return self.client.post(path, json=json, headers=self.headers, **kw)

    def put(self, path, json=None, **kw):
        return self.client.put(path, json=json, headers=self.headers, **kw)

    def patch(self, path, json=None, **kw):
        return self.client.patch(path, json=json, headers=self.headers, **kw)

    def delete(self, path, **kw):
        return self.client.delete(path, headers=self.headers, **kw)

    def add_book(self, **fields):
        body = {"title": "Test Kitabı", "author": "Test Yazar", "category": "Roman", "location": "Moda"}
        body.update(fields)
        res = self.post("/api/books", json=body)
        assert res.status_code == 200, res.text
        return res.json()


@pytest.fixture
def make_user(client):
    """Kullanıcı üretir; test bitince hepsini (kitapları ve sohbetleriyle) siler."""
    created = []

    def _make(name="Test Kullanıcı"):
        user = User(client, name)
        created.append(user)
        return user

    yield _make

    for user in created:
        user.delete("/api/auth/me")


@pytest.fixture
def owner(make_user):
    return make_user("Kitap Sahibi")


@pytest.fixture
def neighbor(make_user):
    return make_user("Komşu Okur")
