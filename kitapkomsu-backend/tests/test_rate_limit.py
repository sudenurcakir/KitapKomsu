"""Hatalı giriş denemesi sınırı (şifre tahmini / kaba kuvvet koruması)."""
import uuid

from conftest import PASSWORD

from app.middleware import rate_limit
from app.middleware.rate_limit import FailedAttemptLimiter


def login(client, email, password, ip="198.51.100.7"):
    return client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
        headers={"X-Forwarded-For": ip},
    )


def test_account_locks_after_five_failures(client, make_user):
    user = make_user()
    for _ in range(5):
        assert login(client, user.email, "yanlis").status_code == 401

    blocked = login(client, user.email, PASSWORD)  # doğru şifre bile kabul edilmez
    assert blocked.status_code == 429
    assert int(blocked.headers["Retry-After"]) > 0
    assert "dakika sonra" in blocked.json()["detail"]


def test_lock_is_per_account(client, make_user):
    target, other = make_user(), make_user()
    for _ in range(5):
        login(client, target.email, "yanlis")
    assert login(client, target.email, PASSWORD).status_code == 429
    assert login(client, other.email, PASSWORD).status_code == 200


def test_successful_login_resets_counter(client, make_user):
    user = make_user()
    for _ in range(4):
        login(client, user.email, "yanlis")
    assert login(client, user.email, PASSWORD).status_code == 200
    for _ in range(4):
        assert login(client, user.email, "yanlis").status_code == 401  # sayaç sıfırlandı, hâlâ kilitli değil


def test_one_address_trying_many_accounts_is_blocked(client):
    attacker = "203.0.113.5"
    for _ in range(20):
        login(client, f"yok-{uuid.uuid4().hex[:8]}@test.com", "yanlis", ip=attacker)

    assert login(client, "baska@test.com", "yanlis", ip=attacker).status_code == 429
    # Saldırgan kendi X-Forwarded-For değerini eklese de proxy'nin eklediği (en sağdaki) adres kullanılır
    assert login(client, "baska@test.com", "yanlis", ip=f"1.1.1.1, {attacker}").status_code == 429
    # Başka bir adres etkilenmez
    assert login(client, "baska@test.com", "yanlis", ip="198.51.100.99").status_code == 401


def test_change_password_locks_after_five_wrong_current_passwords(make_user):
    user = make_user()
    body = {"current_password": "yanlis", "new_password": "YeniSifre1"}
    for _ in range(5):
        assert user.post("/api/auth/change-password", json=body).status_code == 400
    right = {"current_password": PASSWORD, "new_password": "YeniSifre1"}
    assert user.post("/api/auth/change-password", json=right).status_code == 429


def test_lock_expires_after_window(monkeypatch):
    now = [1000.0]
    monkeypatch.setattr(rate_limit.time, "monotonic", lambda: now[0])
    limiter = FailedAttemptLimiter(max_failures=2, window_seconds=60)

    limiter.record_failure("k")
    limiter.record_failure("k")
    assert limiter.retry_after("k") == 60

    now[0] += 30
    assert limiter.retry_after("k") == 30

    now[0] += 31  # süre doldu
    assert limiter.retry_after("k") == 0
