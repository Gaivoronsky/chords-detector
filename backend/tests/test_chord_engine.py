import asyncio
from unittest.mock import patch

import pytest

from chord_engine import ChordRecognitionError, ChordSegment, recognize_file, recognize_pcm

MOCK_RESULT = [
    (0.0, 2.5, "C:maj"),
    (2.5, 5.0, "G:maj"),
    (5.0, 7.0, "A:min"),
]


@pytest.mark.asyncio
@patch("chord_engine.autochord.recognize", return_value=MOCK_RESULT)
async def test_recognize_file_returns_segments(mock_recognize, sample_wav_bytes):
    segments = await recognize_file(sample_wav_bytes, suffix=".wav")

    assert len(segments) == 3
    assert isinstance(segments[0], ChordSegment)
    assert segments[0].chord == "C:maj"
    assert segments[1].start == 2.5
    assert segments[2].end == 7.0
    mock_recognize.assert_called_once()


@pytest.mark.asyncio
@patch("chord_engine.autochord.recognize", side_effect=RuntimeError("bad audio"))
async def test_recognize_file_raises_on_error(mock_recognize, sample_wav_bytes):
    with pytest.raises(ChordRecognitionError, match="Failed to recognize"):
        await recognize_file(sample_wav_bytes)


@pytest.mark.asyncio
@patch("chord_engine.autochord.recognize", return_value=[(0.0, 2.0, "D:maj")])
async def test_recognize_pcm_returns_chord(mock_recognize, sample_pcm_bytes):
    chord = await recognize_pcm(sample_pcm_bytes)

    assert chord == "D:maj"
    mock_recognize.assert_called_once()


@pytest.mark.asyncio
@patch("chord_engine.autochord.recognize", return_value=[(0.0, 2.0, "N")])
async def test_recognize_pcm_returns_none_for_no_chord(mock_recognize, sample_pcm_bytes):
    chord = await recognize_pcm(sample_pcm_bytes)
    assert chord is None


@pytest.mark.asyncio
@patch("chord_engine.autochord.recognize", return_value=[])
async def test_recognize_pcm_returns_none_for_empty_result(mock_recognize, sample_pcm_bytes):
    chord = await recognize_pcm(sample_pcm_bytes)
    assert chord is None


@pytest.mark.asyncio
@patch("chord_engine.autochord.recognize", side_effect=Exception("crash"))
async def test_recognize_pcm_returns_none_on_error(mock_recognize, sample_pcm_bytes):
    chord = await recognize_pcm(sample_pcm_bytes)
    assert chord is None
