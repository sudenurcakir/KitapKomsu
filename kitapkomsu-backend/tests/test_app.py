"""API'nin ayakta olması ve CORS: sadece izin verilen sitelerden istek kabul edilir."""


def preflight(client, origin):
    return client.options(
        "/api/books",
        headers={"Origin": origin, "Access-Control-Request-Method": "GET"},
    )


def test_root(client):
    res = client.get("/")
    assert res.status_code == 200
    assert "çalışıyor" in res.json()["message"]


def test_cors_allows_configured_sites(client):
    for origin in ("http://127.0.0.1:5500", "https://ornek-site.app"):
        res = preflight(client, origin)
        assert res.status_code == 200
        assert res.headers["access-control-allow-origin"] == origin


def test_cors_rejects_other_sites(client):
    res = preflight(client, "https://kotu-niyetli-site.com")
    assert res.status_code == 400
    assert "access-control-allow-origin" not in res.headers
