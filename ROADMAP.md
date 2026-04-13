# Roadmap: Guitar Chord Detection App

> Дата создания: 2026-04-13
> Статус: все задачи pending, реализация не начата

## Метрики проекта

| Параметр | Значение |
|---|---|
| Фазы | 5 (0–4) |
| Задачи | 17 |
| Классов аккордов | 25 |
| Docker-сервисы | 3 (backend, frontend, nginx) |
| ML-модель | autochord (Bi-LSTM-CRF, ~150MB) |

---

## Отличия от исходного плана (guitar_chord_dev_plan.html)

| # | Изменение | Причина |
|---|---|---|
| 1 | Добавлена Фаза 0 — инициализация проекта | Нет git, нет структуры каталогов, нет .gitignore |
| 2 | AudioWorklet вместо ScriptProcessor | ScriptProcessor — deprecated API, браузеры могут удалить |
| 3 | Добавлены unit/интеграционные тесты (pytest) | Исходный план — только ручной curl, регрессии неизбежны |
| 4 | Безопасность выделена в отдельную задачу | Rate limiting, валидация файлов, thread-safety autochord |
| 5 | Structured logging | Без логов невозможно дебажить в продакшене |
| 6 | Проверка совместимости Python 3.12 vs 3.11 | venv = 3.12, план = 3.11, autochord может не работать |
| 7 | Accessibility во фронтенде | aria-labels, keyboard navigation в UI-компонентах |

---

## Граф зависимостей

```
Фаза 0: Инициализация
  ├──→ Фаза 1.1: chord_engine.py
  │      ├──→ Фаза 1.2: FastAPI app
  │      │      ├──→ Фаза 1.3: Безопасность
  │      │      ├──→ Фаза 1.4: Тесты
  │      │      └──→ Фаза 4.1: Логирование
  │      └──→ Фаза 1.5: Backend Dockerfile ──┐
  └──→ Фаза 2.1: Vite проект                 │
         ├──→ Фаза 2.2: useAudioCapture ──┐  │
         └──→ Фаза 2.3: useChordStream  ──┤  │
                                           ▼  │
                    Фаза 2.4: UI компоненты   │
                           │                  │
                    Фаза 2.5: Frontend Docker │
                           │                  │
                           ▼                  ▼
                    Фаза 3.1: Docker Compose
                           │
                    Фаза 3.2: Nginx config
                           │
                    Фаза 3.3: Smoke test
                        ├──→ Фаза 4.2: HTTPS + деплой
                        └──→ Фаза 4.3: README + документация
```

Backend (1.x) и Frontend (2.x) могут разрабатываться **параллельно** после Фазы 0.

---

## Фаза 0: Инициализация проекта

### 0.1 — Git и структура каталогов
- [ ] `git init`
- [ ] Создать структуру:
  ```
  backend/
  backend/tests/
  frontend/
  frontend/src/hooks/
  frontend/src/components/
  frontend/src/types/
  frontend/src/assets/
  ```
- [ ] `.gitignore` (Python, Node, .env, .venv, __pycache__, node_modules, dist)
- [ ] `.env.example` с переменными: `WORKERS=2`, `MAX_FILE_MB=50`, `CORS_ORIGINS=*`

---

## Фаза 1: Backend — Chord Engine

### 1.1 — chord_engine.py
- [ ] Обёртка над `autochord.recognize()`
- [ ] Вход: `bytes` или путь к файлу
- [ ] Выход: `list[dict]` — `[{start: float, end: float, chord: str}]`
- [ ] Сохранение во temp-файл с автоочисткой (`tempfile.NamedTemporaryFile`)
- [ ] Поддержка форматов: WAV, MP3, OGG (через ffmpeg)
- [ ] Обработка ошибок autochord (нераспознанный аудио, битый файл)
- [ ] **Проверить совместимость autochord с Python 3.12** (venv = 3.12, план = 3.11)

### 1.2 — FastAPI приложение (main.py)
- [ ] `POST /analyze` — загрузка файла, валидация расширения и размера, JSON-ответ с аккордами
- [ ] `WS /stream` — WebSocket, приём PCM Int16 чанков (~2 сек буфер), возврат `{chord, confidence}`
- [ ] `GET /health` — healthcheck для Docker
- [ ] CORS middleware (`CORS_ORIGINS` из env)
- [ ] OpenAPI/Swagger документация (FastAPI из коробки, `/docs`)
- [ ] `requirements.txt`:
  ```
  autochord
  fastapi
  uvicorn[standard]
  librosa
  python-multipart
  ```

### 1.3 — Безопасность и устойчивость
- [ ] Rate limiting: `slowapi` или custom middleware (лимит на `/analyze` и `/stream`)
- [ ] Валидация MIME-типов загружаемых файлов (не только расширение)
- [ ] Таймаут анализа: 30 сек максимум на один файл
- [ ] Thread-safety: `autochord.recognize()` может быть не thread-safe — проверить, при необходимости `asyncio.Lock` или `ProcessPoolExecutor`
- [ ] Graceful shutdown WebSocket-соединений при остановке сервера
- [ ] Лимит одновременных WebSocket-соединений

### 1.4 — Тесты backend
- [ ] Зависимости: `pytest`, `httpx`, `pytest-asyncio`
- [ ] Unit-тесты `chord_engine.py` (mock autochord)
- [ ] Интеграционные тесты `POST /analyze` (тестовый WAV в `tests/fixtures/`)
- [ ] Интеграционный тест `GET /health`
- [ ] Тест WebSocket `/stream` (отправка PCM-чанка, проверка ответа)
- [ ] Тесты edge-cases: пустой файл, слишком большой файл, невалидный формат

### 1.5 — Dockerfile backend
- [ ] Base image: `python:3.11-slim` (или 3.12 после проверки)
- [ ] `apt-get install ffmpeg libsndfile1`
- [ ] `COPY requirements.txt` → `pip install`
- [ ] `COPY . .`
- [ ] `HEALTHCHECK` директива → `curl localhost:8000/health`
- [ ] Non-root user для безопасности
- [ ] `.dockerignore` (tests, .venv, __pycache__)

---

## Фаза 2: Frontend — React UI

### 2.1 — Инициализация Vite проекта
- [ ] `npm create vite@latest` → React + TypeScript
- [ ] TypeScript strict mode
- [ ] Структура каталогов: `hooks/`, `components/`, `types/`, `assets/`
- [ ] Базовый `App.tsx` с переключением режимов (Real-time / File Upload)
- [ ] Переменная `VITE_API_URL` для API endpoint

### 2.2 — useAudioCapture hook
- [ ] `getUserMedia({ audio: true })` → `AudioContext`
- [ ] **AudioWorklet** (НЕ ScriptProcessor) → PCM Int16 чанки
- [ ] Буферизация ~2 сек перед отправкой
- [ ] Состояния: `idle`, `recording`, `error`
- [ ] Обработка отказа в доступе к микрофону (PermissionDeniedError)
- [ ] Визуализация waveform через Canvas + AnalyserNode
- [ ] Cleanup: остановка MediaStream при unmount

### 2.3 — useChordStream hook
- [ ] WebSocket-клиент к `/ws/stream`
- [ ] Отправка PCM-чанков из useAudioCapture
- [ ] Получение `{ chord: string, confidence: number }`
- [ ] Auto-reconnect с exponential backoff (1s → 2s → 4s → max 30s)
- [ ] Состояния: `connecting`, `connected`, `disconnected`, `error`
- [ ] Cleanup при unmount (close WebSocket)

### 2.4 — UI компоненты
- [ ] **CurrentChord** — крупное отображение аккорда (80px шрифт)
  - SVG-диаграмма грифа с позициями пальцев для 25 аккордов
  - Статичный mapping chord → finger positions
  - Анимация смены аккорда (CSS transition)
- [ ] **ChordTimeline** — режим загрузки файла
  - Таймлайн аккордов с timestamps
  - Горизонтальный скролл
  - Экспорт в текстовый формат
- [ ] **FileUpload** — загрузка файла
  - Drag & drop зона
  - `input[type=file]` fallback
  - Индикатор прогресса загрузки
  - Валидация формата на клиенте (wav/mp3/ogg)
- [ ] **Waveform** — визуализация аудиосигнала (Canvas)
- [ ] **Accessibility**:
  - `aria-live="polite"` для CurrentChord (скринридер озвучивает смену аккорда)
  - `aria-label` на интерактивных элементах
  - Keyboard navigation (Tab, Enter, Space)

### 2.5 — Dockerfile frontend
- [ ] Stage 1: `node:20-alpine` → `npm ci` → `npm run build`
- [ ] Stage 2: `nginx:alpine` → копирование `dist/`
- [ ] Nginx конфиг для SPA (`try_files $uri /index.html`)
- [ ] `VITE_API_URL` через build args
- [ ] `.dockerignore` (node_modules, dist)

---

## Фаза 3: Docker Compose — сборка

### 3.1 — docker-compose.yml
- [ ] Сервис `backend`: port 8000, volume `model-cache:/root/.autochord`
- [ ] Сервис `frontend`: port 3000
- [ ] Сервис `nginx`: port 80, depends_on backend + frontend с healthcheck
- [ ] `env_file: .env` для backend
- [ ] Network: общая сеть `app-net`
- [ ] `.env.example` → `.env` инструкция в README

### 3.2 — nginx.conf
- [ ] `/api/` → `proxy_pass http://backend:8000/`
- [ ] `/ws/` → `proxy_pass http://backend:8000/` с WebSocket upgrade:
  ```nginx
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  ```
- [ ] `/` → `proxy_pass http://frontend:3000/`
- [ ] Gzip-сжатие для JS/CSS/JSON
- [ ] Security headers: `X-Content-Type-Options`, `X-Frame-Options`, `X-XSS-Protection`
- [ ] Client max body size = `MAX_FILE_MB` MB

### 3.3 — Интеграционный smoke test
- [ ] `docker compose up --build` без ошибок
- [ ] `localhost:80` — загружается UI
- [ ] Загрузка WAV-файла → таймлайн аккордов
- [ ] Real-time режим → микрофон захватывается, аккорды отображаются
- [ ] Перезапуск backend → модель не скачивается заново (volume cache)
- [ ] `localhost:80/api/health` → `{"status": "ok"}`

---

## Фаза 4: Полировка и деплой

### 4.1 — Логирование и мониторинг
- [ ] Structured logging в backend (structlog или loguru)
- [ ] Логировать: время анализа, размер файла, количество аккордов, ошибки
- [ ] Request ID для трассировки запросов
- [ ] WebSocket: логировать подключение, отключение, ошибки
- [ ] Доступ к логам: `docker compose logs -f backend`

### 4.2 — HTTPS и production-деплой
- [ ] Certbot + Let's Encrypt в nginx (или вынести за Caddy/Traefik)
- [ ] `getUserMedia` **требует HTTPS** на любом домене кроме localhost
- [ ] Инструкция деплоя на VPS:
  ```bash
  git clone <repo>
  cp .env.example .env
  # отредактировать .env
  docker compose up -d
  ```
- [ ] Альтернатива: Cloud Run / Fly.io (с учётом WebSocket поддержки)
- [ ] Production-настройки uvicorn: `--workers`, `--log-level`

### 4.3 — README и документация
- [ ] Описание проекта и возможностей
- [ ] Скриншоты/GIF UI
- [ ] Quick start: `docker compose up`
- [ ] Конфигурация: таблица переменных `.env`
- [ ] API-документация: ссылка на `/docs` (Swagger)
- [ ] Архитектура: схема сервисов
- [ ] Поддерживаемые аккорды: список 25 классов
- [ ] Лицензия

---

## Стек технологий

| Слой | Технологии |
|---|---|
| ML-модель | autochord (Bi-LSTM-CRF), NNLS-Chroma VAMP, 25 chord классов |
| Backend | Python 3.11+, FastAPI, uvicorn, librosa, ffmpeg |
| Frontend | React, TypeScript, Vite, Web Audio API (AudioWorklet) |
| Инфраструктура | Docker Compose, nginx (reverse proxy), volume для модели |
| Аудио pipeline | getUserMedia → AudioWorklet → PCM Int16 → WebSocket → autochord |
| Режимы | Real-time (микрофон), File upload (WAV/MP3/OGG) |
