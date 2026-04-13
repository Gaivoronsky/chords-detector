# Guitar Chord Detection

Веб-приложение для распознавания гитарных аккордов в реальном времени и из аудиофайлов. Использует ML-модель autochord (Bi-LSTM-CRF) для классификации 25 типов аккордов.

## Возможности

- **Режим реального времени** — захват звука с микрофона через браузер, распознавание аккордов по WebSocket с задержкой ~2 сек
- **Загрузка файлов** — анализ WAV, MP3, OGG файлов (до 50 МБ), таймлайн аккордов с временными метками
- **Визуализация** — waveform аудиосигнала, текущий аккорд крупным шрифтом, таймлайн для файлового режима
- **Docker-развёртывание** — один `docker compose up` поднимает всё

## Быстрый старт

### Установка одной командой (Windows)

Откройте **PowerShell** и вставьте:

```powershell
powershell -ExecutionPolicy Bypass -Command "irm https://raw.githubusercontent.com/Gaivoronsky/chords-detector/master/install.ps1 | iex"
```

Эта команда автоматически:
1. Скачает проект (через git или ZIP-архив если git не установлен)
2. Создаст файл настроек `.env`
3. Проверит Docker Desktop — предложит установить если нет
4. Запустит Docker Desktop если он не запущен
5. Соберёт и запустит все контейнеры
6. Откроет приложение в браузере по адресу `http://localhost`

> При первом запуске загрузка Docker-образов и ML-модели (~150 МБ) может занять 5–10 минут.

### Ручная установка (Windows)

1. Скачайте или клонируйте проект
2. Дважды кликните на файл **`start.bat`** в корне проекта

### Linux / macOS

```bash
git clone https://github.com/Gaivoronsky/chords-detector.git
cd chords-detector
cp .env.example .env
docker compose up --build
```

Приложение будет доступно на `http://localhost`.

### Остановка

```bash
docker compose down
```

Для удаления данных модели (пересоздаст кеш при следующем запуске):

```bash
docker compose down -v
```

## Архитектура

```
┌─────────┐       ┌────────────────┐       ┌──────────────┐
│ Браузер │──80──▶│     nginx      │──────▶│   frontend   │
│         │       │  reverse proxy │       │  React+Vite  │
│         │       │                │       │   :3000      │
│         │       │  /api/* ──────▶│───┐   └──────────────┘
│         │       │  /ws/*  ──────▶│───┤
└─────────┘       └────────────────┘   │   ┌──────────────┐
                                       └──▶│   backend    │
                                           │  FastAPI     │
                                           │  autochord   │
                                           │   :8000      │
                                           └──────────────┘
```

**Три Docker-сервиса за nginx reverse proxy:**

| Сервис | Технология | Роль |
|--------|-----------|------|
| **backend** | Python 3.11, FastAPI, uvicorn | REST API и WebSocket для распознавания аккордов |
| **frontend** | React 19, TypeScript, Vite | Веб-интерфейс, захват аудио через AudioWorklet |
| **nginx** | nginx:alpine | Проксирование `/api/` и `/ws/` на backend, всё остальное на frontend |

ML-модель (~150 МБ) кешируется в Docker volume `model-cache` и не скачивается повторно при перезапуске.

## API

Swagger-документация доступна по адресу `http://localhost/api/docs` после запуска.

### `GET /api/health`

Проверка состояния сервера.

```json
{"status": "ok"}
```

### `POST /api/analyze`

Загрузка аудиофайла для анализа. Rate limit: 10 запросов в минуту.

**Параметры:** `file` — аудиофайл (WAV, MP3 или OGG, до 50 МБ)

**Ответ:**

```json
{
  "chords": [
    {"start": 0.0, "end": 2.5, "chord": "C:maj"},
    {"start": 2.5, "end": 5.0, "chord": "G:maj"},
    {"start": 5.0, "end": 7.5, "chord": "A:min"}
  ]
}
```

### `WS /ws/stream`

WebSocket для распознавания в реальном времени.

- **Вход:** бинарные PCM Int16 mono чанки (44100 Hz)
- **Буфер:** 2 секунды (176400 байт), после заполнения буфера отправляется результат
- **Ответ:** `{"chord": "C:maj"}` или `{"chord": null}`
- **Лимит:** 10 одновременных соединений

## Поддерживаемые аккорды

Модель autochord распознаёт 25 классов (мажорные, минорные, доминантсептаккорды и др.):

```
C:maj  C:min  C#:maj  C#:min
D:maj  D:min  D#:maj  D#:min
E:maj  E:min
F:maj  F:min  F#:maj  F#:min
G:maj  G:min  G#:maj  G#:min
A:maj  A:min  A#:maj  A#:min
B:maj  B:min
N (нет аккорда)
```

## Конфигурация

Настройки задаются через файл `.env` в корне проекта:

| Переменная | По умолчанию | Описание |
|------------|-------------|----------|
| `WORKERS` | `2` | Количество воркеров uvicorn |
| `MAX_FILE_MB` | `50` | Максимальный размер загружаемого файла (МБ) |
| `CORS_ORIGINS` | `*` | Разрешённые CORS-домены (через запятую) |
| `VITE_API_URL` | — | Базовый URL API для фронтенда (при сборке) |

## Разработка

### Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Тесты

```bash
cd backend
pip install -r requirements-dev.txt
pytest

# Один конкретный тест
pytest tests/test_analyze.py -k "test_name"
```

## Стек технологий

| Слой | Технологии |
|------|-----------|
| ML-модель | autochord (Bi-LSTM-CRF), NNLS-Chroma VAMP plugin |
| Backend | Python 3.11, FastAPI, uvicorn, librosa, TensorFlow |
| Frontend | React 19, TypeScript, Vite, Web Audio API (AudioWorklet) |
| Инфраструктура | Docker Compose, nginx, Docker volumes |
| Аудио пайплайн | getUserMedia → AudioWorklet → PCM Int16 → WebSocket → autochord |

## Ограничения

- `getUserMedia` (доступ к микрофону) требует **HTTPS** в продакшене — на `localhost` работает без TLS
- Буфер WebSocket — 2 секунды, баланс между задержкой и точностью распознавания
- `autochord.recognize()` не является thread-safe — используется `asyncio.Lock`
