# NutriKidney API — FastAPI + the on-device TFLite food detector.
# Build from the repo root:  docker build -t nutrikidney-api .
# Runs on Hugging Face Spaces (Docker SDK, port 7860, uid 1000), Render,
# Fly.io or Railway; they set $PORT, which overrides the 7860 default.
FROM python:3.13-slim

RUN useradd -m -u 1000 user
WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    FASTEMBED_CACHE_PATH=/app/.cache/fastembed \
    PORT=7860

# Pinned lock (regenerate: see the header of backend/requirements.lock).
# Installed with uv, the same resolver that wrote the lock (pip rejects
# backports-strenum 1.3.1's stale Requires-Python upper bound).
COPY --from=ghcr.io/astral-sh/uv:0.9 /uv /bin/uv
COPY backend/requirements.lock backend/requirements.lock
RUN uv pip install --system --no-cache -r backend/requirements.lock

# Bake the embedding + reranker ONNX models into the image so a cold start
# doesn't download ~110 MB (model names from rag/config.py, rag/retrieval.py).
RUN python -c "from fastembed import TextEmbedding; from fastembed.rerank.cross_encoder import TextCrossEncoder; \
TextEmbedding('sentence-transformers/all-MiniLM-L6-v2'); TextCrossEncoder('Xenova/ms-marco-MiniLM-L-6-v2')"

COPY assets/models/food_detect.tflite assets/models/food_detect.tflite
COPY backend/ backend/
RUN chown -R user:user /app

USER user
WORKDIR /app/backend
EXPOSE 7860
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s \
    CMD python -c "import os, urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.environ[\"PORT\"]}/health', timeout=4)"
CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT} --proxy-headers --forwarded-allow-ips='*'"]
