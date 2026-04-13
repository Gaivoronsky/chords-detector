import io
import sys
import wave
from unittest.mock import MagicMock

import pytest

# Mock autochord before any module imports it
_mock_autochord = MagicMock()
_mock_autochord.recognize = MagicMock(return_value=[])
sys.modules["autochord"] = _mock_autochord


@pytest.fixture
def sample_wav_bytes() -> bytes:
    """Generate a minimal valid WAV file (1 second of silence)."""
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(44100)
        wf.writeframes(b"\x00\x00" * 44100)
    return buf.getvalue()


@pytest.fixture
def sample_pcm_bytes() -> bytes:
    """Generate 2 seconds of silent PCM Int16 mono at 44100Hz."""
    return b"\x00\x00" * (44100 * 2)
