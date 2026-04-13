FROM python:3.11-slim

RUN apt-get update && \
    apt-get install -y --no-install-recommends ffmpeg libsndfile1 curl build-essential && \
    rm -rf /var/lib/apt/lists/*

RUN useradd --create-home appuser
WORKDIR /home/appuser/app

COPY requirements.txt .
# numpy must be installed first — vamp's setup.py imports it at metadata generation time
RUN pip install --no-cache-dir numpy && \
    pip install --no-cache-dir -r requirements.txt

# Copy VAMP plugin so autochord can find nnls-chroma
RUN mkdir -p /usr/local/lib/vamp && \
    cp /usr/local/lib/python3.11/site-packages/autochord/res/nnls-chroma.so /usr/local/lib/vamp/

# Pre-create model cache dir with correct ownership (Docker volume mounts preserve ownership if dir exists)
RUN mkdir -p /home/appuser/.autochord && \
    chown appuser:appuser /home/appuser/.autochord

COPY . .

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
    CMD curl -f http://localhost:8000/health || exit 1

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
