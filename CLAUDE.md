# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Guitar Chord Detection App — real-time and file-based guitar chord recognition using the autochord ML model (Bi-LSTM-CRF, 25 chord classes). Two modes: live microphone via WebSocket and file upload (WAV/MP3/OGG) via REST.

## Architecture

Three Docker services behind nginx reverse proxy:

- **backend/** — Python, FastAPI, uvicorn. `chord_engine.py` wraps `autochord.recognize()`. Endpoints: `POST /analyze` (file upload), `WS /stream` (real-time PCM chunks), `GET /health`.
- **frontend/** — React + TypeScript + Vite. Audio capture via AudioWorklet (not ScriptProcessor — it's deprecated). Hooks: `useAudioCapture` (mic → PCM Int16, 2s buffer), `useChordStream` (WebSocket client with auto-reconnect).
- **nginx** — reverse proxy. `/api/` and `/ws/` → backend:8000, everything else → frontend:3000. WebSocket requires `proxy_http_version 1.1` + Upgrade headers.

autochord model (~150MB) is cached in a Docker volume (`model-cache:/root/.autochord`).

## Build & Run

```bash
# Full stack
docker compose up --build

# Backend only (development)
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Frontend only (development)
cd frontend
npm install
npm run dev

# Run backend tests
cd backend
pytest

# Run a single test
cd backend
pytest tests/test_analyze.py -k "test_name"
```

## Key Constraints

- `getUserMedia` requires HTTPS in production (localhost is exempt) — without TLS the browser blocks microphone access
- `autochord.recognize()` may not be thread-safe — use `asyncio.Lock` or `ProcessPoolExecutor` for concurrent requests
- WebSocket audio buffer is 2 seconds — balance between latency and detection accuracy
- Python version: verify autochord compatibility with 3.12 before choosing base image (plan targets 3.11-slim)
- nginx must pass WebSocket upgrade headers or `/ws/` connections silently fail

## Environment Variables (.env)

| Variable | Default | Description |
|---|---|---|
| `WORKERS` | `2` | uvicorn worker count |
| `MAX_FILE_MB` | `50` | Max upload file size |
| `CORS_ORIGINS` | `*` | Allowed CORS origins |
| `VITE_API_URL` | — | API base URL for frontend build |
