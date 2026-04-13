from unittest.mock import AsyncMock, patch

from starlette.testclient import TestClient


@patch("chord_engine.autochord")
def _get_client(mock_ac):
    from main import app
    return TestClient(app)


@patch("main.chord_engine.recognize_pcm", new_callable=AsyncMock, return_value="E:min")
def test_websocket_stream_returns_chord(mock_recognize, sample_pcm_bytes):
    client = _get_client()
    # 2 seconds of PCM Int16 mono at 44100Hz = 176400 bytes
    pcm_2sec = b"\x00\x00" * (44100 * 2)

    with client.websocket_connect("/stream") as ws:
        ws.send_bytes(pcm_2sec)
        data = ws.receive_json()
        assert data["chord"] == "E:min"


@patch("main.chord_engine.recognize_pcm", new_callable=AsyncMock, return_value=None)
def test_websocket_stream_no_chord(mock_recognize):
    client = _get_client()
    pcm_2sec = b"\x00\x00" * (44100 * 2)

    with client.websocket_connect("/stream") as ws:
        ws.send_bytes(pcm_2sec)
        data = ws.receive_json()
        assert data["chord"] is None


@patch("main.chord_engine.recognize_pcm", new_callable=AsyncMock, return_value="A:maj")
def test_websocket_stream_buffering(mock_recognize):
    """Send data in small chunks; chord returned only after 2s buffer fills."""
    client = _get_client()
    chunk_size = 44100  # quarter of buffer
    chunk = b"\x00\x00" * (chunk_size // 2)

    with client.websocket_connect("/stream") as ws:
        # Send 3 chunks (not enough for 2 sec buffer)
        for _ in range(3):
            ws.send_bytes(chunk)

        # 4th chunk fills the buffer
        ws.send_bytes(chunk)
        data = ws.receive_json()
        assert data["chord"] == "A:maj"
