from unittest.mock import patch

from starlette.testclient import TestClient


@patch("chord_engine.autochord")
def test_health_returns_ok(mock_autochord):
    from main import app

    client = TestClient(app)
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
