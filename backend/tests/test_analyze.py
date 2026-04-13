from unittest.mock import AsyncMock, patch

from starlette.testclient import TestClient

MOCK_SEGMENTS = [
    type("Seg", (), {"start": 0.0, "end": 3.0, "chord": "C:maj"})(),
    type("Seg", (), {"start": 3.0, "end": 6.0, "chord": "G:maj"})(),
]


@patch("chord_engine.autochord")
def _get_client(mock_ac):
    from main import app
    return TestClient(app)


def _client():
    return _get_client()


@patch("main.chord_engine.recognize_file", new_callable=AsyncMock, return_value=MOCK_SEGMENTS)
def test_analyze_valid_wav(mock_recognize, sample_wav_bytes):
    client = _client()
    response = client.post(
        "/analyze",
        files={"file": ("test.wav", sample_wav_bytes, "audio/wav")},
    )
    assert response.status_code == 200
    data = response.json()
    assert "chords" in data
    assert len(data["chords"]) == 2
    assert data["chords"][0]["chord"] == "C:maj"


def test_analyze_unsupported_format(sample_wav_bytes):
    client = _client()
    response = client.post(
        "/analyze",
        files={"file": ("test.txt", b"not audio", "text/plain")},
    )
    assert response.status_code == 415


def test_analyze_invalid_magic_bytes(sample_wav_bytes):
    client = _client()
    response = client.post(
        "/analyze",
        files={"file": ("test.wav", b"FAKE" + b"\x00" * 100, "audio/wav")},
    )
    assert response.status_code == 415


def test_analyze_empty_file():
    client = _client()
    response = client.post(
        "/analyze",
        files={"file": ("test.wav", b"", "audio/wav")},
    )
    assert response.status_code == 415
