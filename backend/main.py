import asyncio
import os
from contextlib import asynccontextmanager

import structlog
from fastapi import FastAPI, File, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from starlette.requests import Request

import chord_engine

logger = structlog.get_logger()

MAX_FILE_MB = int(os.getenv("MAX_FILE_MB", "50"))
MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "*").split(",")
MAX_WS_CONNECTIONS = 10
ANALYSIS_TIMEOUT = 30.0

ALLOWED_EXTENSIONS = {".wav", ".mp3", ".ogg"}
MAGIC_BYTES = {
    b"RIFF": ".wav",
    b"ID3\x03": ".mp3",
    b"ID3\x04": ".mp3",
    b"\xff\xfb": ".mp3",
    b"\xff\xf3": ".mp3",
    b"\xff\xf2": ".mp3",
    b"OggS": ".ogg",
}

_active_ws_connections = 0
_ws_lock = asyncio.Lock()

# PCM buffer: 2 seconds of 16-bit mono at 44100Hz
BUFFER_SIZE = 44100 * 2 * 2  # 176400 bytes

limiter = Limiter(key_func=get_remote_address)


def _validate_magic_bytes(data: bytes) -> bool:
    for magic in MAGIC_BYTES:
        if data[: len(magic)] == magic:
            return True
    return False


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("starting_model_warmup")
    await chord_engine.warmup()
    logger.info("model_warmup_complete")
    yield


app = FastAPI(title="Guitar Chord Detection API", lifespan=lifespan)
app.state.limiter = limiter

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(request: Request, exc: RateLimitExceeded):
    return JSONResponse(
        status_code=429,
        content={"detail": "Rate limit exceeded. Try again later."},
    )


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/analyze")
@limiter.limit("10/minute")
async def analyze(request: Request, file: UploadFile = File(...)):
    # Validate extension
    filename = file.filename or ""
    ext = os.path.splitext(filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        return JSONResponse(
            status_code=415,
            content={"detail": f"Unsupported format. Allowed: {', '.join(ALLOWED_EXTENSIONS)}"},
        )

    # Read and validate size
    data = await file.read()
    if len(data) > MAX_FILE_BYTES:
        return JSONResponse(
            status_code=413,
            content={"detail": f"File too large. Max {MAX_FILE_MB}MB."},
        )

    # Validate magic bytes
    if len(data) < 4 or not _validate_magic_bytes(data):
        return JSONResponse(
            status_code=415,
            content={"detail": "File content does not match a supported audio format."},
        )

    # Recognize with timeout
    try:
        segments = await asyncio.wait_for(
            chord_engine.recognize_file(data, suffix=ext),
            timeout=ANALYSIS_TIMEOUT,
        )
    except asyncio.TimeoutError:
        logger.error("analysis_timeout", filename=filename, size=len(data))
        return JSONResponse(
            status_code=504,
            content={"detail": "Analysis timed out."},
        )
    except chord_engine.ChordRecognitionError as exc:
        logger.error("recognition_error", filename=filename, error=str(exc))
        return JSONResponse(
            status_code=422,
            content={"detail": str(exc)},
        )

    logger.info(
        "analysis_complete",
        filename=filename,
        size_bytes=len(data),
        chord_count=len(segments),
    )

    return {
        "chords": [
            {"start": s.start, "end": s.end, "chord": s.chord}
            for s in segments
        ]
    }


@app.websocket("/stream")
async def stream(websocket: WebSocket):
    global _active_ws_connections

    async with _ws_lock:
        if _active_ws_connections >= MAX_WS_CONNECTIONS:
            await websocket.close(code=1013)
            return
        _active_ws_connections += 1

    await websocket.accept()
    logger.info("ws_connected", active=_active_ws_connections)

    buffer = bytearray()
    try:
        while True:
            data = await websocket.receive_bytes()
            buffer.extend(data)

            if len(buffer) >= BUFFER_SIZE:
                pcm_chunk = bytes(buffer[:BUFFER_SIZE])
                buffer = buffer[BUFFER_SIZE:]

                chord = await chord_engine.recognize_pcm(pcm_chunk)
                await websocket.send_json({"chord": chord})
    except WebSocketDisconnect:
        pass
    except Exception as exc:
        logger.error("ws_error", error=str(exc))
    finally:
        async with _ws_lock:
            _active_ws_connections -= 1
        logger.info("ws_disconnected", active=_active_ws_connections)
