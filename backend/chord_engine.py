import asyncio
import os
import tempfile
import wave
from dataclasses import dataclass

import autochord


@dataclass
class ChordSegment:
    start: float
    end: float
    chord: str


class ChordRecognitionError(Exception):
    pass


_engine_lock = asyncio.Lock()


async def warmup() -> None:
    """Pre-load autochord model at startup."""
    loop = asyncio.get_event_loop()
    # Generate a tiny silent WAV to trigger model download
    tmp = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
    try:
        with wave.open(tmp.name, "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(44100)
            wf.writeframes(b"\x00\x00" * 44100)  # 1 second of silence
        async with _engine_lock:
            await loop.run_in_executor(None, autochord.recognize, tmp.name)
    except Exception:
        pass  # Model download may succeed even if recognition of silence fails
    finally:
        os.unlink(tmp.name)


async def recognize_file(file_bytes: bytes, suffix: str = ".wav") -> list[ChordSegment]:
    """Recognize chords from an uploaded audio file.

    Args:
        file_bytes: Raw file content (WAV, MP3, or OGG).
        suffix: File extension including the dot.

    Returns:
        List of ChordSegment with start/end times and chord names.
    """
    tmp_path = None
    try:
        fd, tmp_path = tempfile.mkstemp(suffix=suffix)
        os.write(fd, file_bytes)
        os.close(fd)

        loop = asyncio.get_event_loop()
        async with _engine_lock:
            result = await loop.run_in_executor(
                None, autochord.recognize, tmp_path
            )

        return [
            ChordSegment(start=float(s), end=float(e), chord=str(c))
            for s, e, c in result
        ]
    except Exception as exc:
        raise ChordRecognitionError(f"Failed to recognize chords: {exc}") from exc
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.unlink(tmp_path)


async def recognize_pcm(
    pcm_data: bytes, sample_rate: int = 44100
) -> str | None:
    """Recognize chord from raw PCM Int16 mono audio.

    Args:
        pcm_data: Raw PCM Int16 little-endian mono audio bytes.
        sample_rate: Sample rate in Hz.

    Returns:
        Chord name string, or None if no chord detected.
    """
    tmp_path = None
    try:
        fd, tmp_path = tempfile.mkstemp(suffix=".wav")
        os.close(fd)

        with wave.open(tmp_path, "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)  # 16-bit
            wf.setframerate(sample_rate)
            wf.writeframes(pcm_data)

        loop = asyncio.get_event_loop()
        async with _engine_lock:
            result = await loop.run_in_executor(
                None, autochord.recognize, tmp_path
            )

        if not result:
            return None

        # Return the dominant chord (longest segment in the 2s clip)
        best = max(result, key=lambda seg: seg[1] - seg[0])
        chord = str(best[2])
        return None if chord == "N" else chord
    except Exception:
        return None
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.unlink(tmp_path)
