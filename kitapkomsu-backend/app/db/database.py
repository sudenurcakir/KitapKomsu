import os
import threading
import time
import psycopg2
import psycopg2.extensions
import psycopg2.extras
import psycopg2.pool
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

SCHEMA_PATH = Path(__file__).parent / "schema.sql"
DATABASE_URL = os.getenv("DATABASE_URL")


class CursorWrapper:
    """psycopg2 cursor'ını sqlite3.Row benzeri davranışla sarmalar."""
    def __init__(self, cursor):
        self._cursor = cursor

    def execute(self, query, params=()):
        self._cursor.execute(query, params)
        return self

    def fetchone(self):
        return self._cursor.fetchone()

    def fetchall(self):
        return self._cursor.fetchall()

    @property
    def rowcount(self):
        return self._cursor.rowcount


class ConnWrapper:
    """
    psycopg2 bağlantısını, eski sqlite3 kodunun kullandığı
    conn.execute(...) kısayoluyla uyumlu hale getirir.
    """
    def __init__(self, conn):
        self._conn = conn
        self._returned = False

    def execute(self, query, params=()):
        cur = self._conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
        cur.execute(query, params)
        return CursorWrapper(cur)

    def executescript(self, script):
        cur = self._conn.cursor()
        cur.execute(script)
        return cur

    def cursor(self):
        cur = self._conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
        return CursorWrapper(cur)

    def commit(self):
        self._conn.commit()

    def close(self):
        """Bağlantıyı kapatmak yerine havuza geri verir."""
        if self._returned:
            return
        self._returned = True
        _release(self._conn)

    def __del__(self):
        # Hata yüzünden close() çağrılmadan çıkılan yollarda bağlantı kaybolmasın
        try:
            self.close()
        except Exception:
            pass


# ---- Bağlantı havuzu ----
# Her istekte yeni bağlantı açmak (~1 sn) yerine açık bağlantıları tekrar kullanırız.
POOL_MIN, POOL_MAX = 1, 10
IDLE_CHECK_SECONDS = 30  # bu kadar boşta kalan bağlantı kullanılmadan önce yoklanır
CONNECT_KWARGS = dict(connect_timeout=10, keepalives=1, keepalives_idle=30,
                      keepalives_interval=10, keepalives_count=3)

_pool = None
_pool_lock = threading.Lock()
_last_used = {}      # id(conn) -> son kullanım zamanı
_unpooled = set()    # havuz doluyken açılan geçici bağlantılar


def _get_pool():
    global _pool
    if _pool is None:
        with _pool_lock:
            if _pool is None:
                _pool = psycopg2.pool.ThreadedConnectionPool(POOL_MIN, POOL_MAX, DATABASE_URL, **CONNECT_KWARGS)
    return _pool


def _is_alive(conn) -> bool:
    if conn.closed:
        return False
    if time.monotonic() - _last_used.get(id(conn), 0) < IDLE_CHECK_SECONDS:
        return True
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT 1")
        conn.rollback()
        return True
    except psycopg2.Error:
        return False


def _acquire():
    pool = _get_pool()
    for _ in range(POOL_MAX + 1):
        try:
            conn = pool.getconn()
        except psycopg2.pool.PoolError:
            # Havuz dolu: geçici bir bağlantı aç, işi bitince kapanır
            conn = psycopg2.connect(DATABASE_URL, **CONNECT_KWARGS)
            _unpooled.add(id(conn))
            return conn
        if _is_alive(conn):
            return conn
        # Kopmuş bağlantı (ör. Neon uykuya geçti): at ve yenisini dene
        _last_used.pop(id(conn), None)
        pool.putconn(conn, close=True)
    raise psycopg2.OperationalError("Veritabanına bağlanılamadı.")


def _release(conn):
    if id(conn) in _unpooled:
        _unpooled.discard(id(conn))
        conn.close()
        return
    broken = conn.closed
    if not broken and conn.get_transaction_status() != psycopg2.extensions.TRANSACTION_STATUS_IDLE:
        try:
            conn.rollback()  # commit edilmemiş / yarım kalmış işlemi temizle
        except psycopg2.Error:
            broken = True
    if broken:
        _last_used.pop(id(conn), None)
    else:
        _last_used[id(conn)] = time.monotonic()
    _get_pool().putconn(conn, close=broken)


def get_connection():
    conn = ConnWrapper(_acquire())
    return conn


def init_db():
    conn = get_connection()
    with open(SCHEMA_PATH, "r", encoding="utf-8") as f:
        conn.executescript(f.read())
    conn.commit()
    conn.close()