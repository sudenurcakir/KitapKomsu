"""
Hatalı giriş denemesi sınırı (kaba kuvvet / şifre tahmini koruması).

Sayaçlar sunucunun hafızasında tutulur. Render'da backend tek bir süreçte
çalıştığı için bu yeterli; sunucu yeniden başlarsa sayaçlar sıfırlanır.
Birden fazla sunucuya geçilirse sayaçların ortak bir yerde (ör. Redis)
tutulması gerekir.
"""
import math
import threading
import time
from collections import deque

from fastapi import HTTPException, Request


class FailedAttemptLimiter:
    """Bir anahtar (e-posta, IP, kullanıcı) için belli süre içindeki hatalı denemeleri sayar."""

    def __init__(self, max_failures: int, window_seconds: int):
        self.max_failures = max_failures
        self.window = window_seconds
        self._failures: dict[str, deque] = {}
        self._lock = threading.Lock()

    def _prune(self, key: str, now: float) -> deque:
        attempts = self._failures.get(key)
        if attempts is None:
            return deque()
        while attempts and now - attempts[0] > self.window:
            attempts.popleft()
        if not attempts:
            self._failures.pop(key, None)
        return attempts

    def retry_after(self, key: str) -> int:
        """Engelliyse kaç saniye beklenmesi gerektiği, değilse 0."""
        now = time.monotonic()
        with self._lock:
            attempts = self._prune(key, now)
            if len(attempts) < self.max_failures:
                return 0
            return max(1, math.ceil(self.window - (now - attempts[0])))

    def record_failure(self, key: str) -> None:
        now = time.monotonic()
        with self._lock:
            self._prune(key, now)
            self._failures.setdefault(key, deque()).append(now)
            # Hafıza sınırsız büyümesin: çok anahtar birikirse eskileri temizle
            if len(self._failures) > 10_000:
                for k in list(self._failures):
                    self._prune(k, now)

    def reset(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)

    def clear(self) -> None:
        """Testler için: bütün sayaçları sıfırla."""
        with self._lock:
            self._failures.clear()


WINDOW_SECONDS = 15 * 60
per_email = FailedAttemptLimiter(max_failures=5, window_seconds=WINDOW_SECONDS)   # tek hesaba saldırı
per_ip = FailedAttemptLimiter(max_failures=20, window_seconds=WINDOW_SECONDS)     # bir adresten çok hesaba
per_user = FailedAttemptLimiter(max_failures=5, window_seconds=WINDOW_SECONDS)    # şifre değiştirmede mevcut şifre


def client_ip(request: Request) -> str:
    """
    Render bir proxy arkasında çalışır; gerçek istemci adresi X-Forwarded-For'dadır.
    İstemci bu başlığa kendi değerini ekleyebileceği için en sağdaki (proxy'nin
    eklediği) değer kullanılır.
    """
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[-1].strip()
    return request.client.host if request.client else "bilinmiyor"


def ensure_not_blocked(*checks: tuple[FailedAttemptLimiter, str]) -> None:
    """Herhangi bir anahtar engelliyse 429 döner (veritabanına ve bcrypt'e hiç gitmeden)."""
    wait = max(limiter.retry_after(key) for limiter, key in checks)
    if wait:
        minutes = math.ceil(wait / 60)
        raise HTTPException(
            status_code=429,
            detail=f"Çok fazla hatalı deneme. {minutes} dakika sonra tekrar dene.",
            headers={"Retry-After": str(wait)},
        )
