# syntax=docker/dockerfile:1
# ---- Adversarial Digital Twin — Backend image ----
FROM python:3.11-slim AS base

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    ADT_MODEL_DIR=/app/artifacts/models

WORKDIR /app

# System deps for scipy/librosa (libsndfile) — kept minimal.
RUN apt-get update && apt-get install -y --no-install-recommends \
        build-essential libsndfile1 curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt requirements-optional.txt ./
RUN pip install --upgrade pip && pip install -r requirements.txt

# Uncomment to bake the full model zoo into the image:
# RUN pip install -r requirements-optional.txt

COPY app ./app
COPY scripts ./scripts

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
    CMD curl -fsS http://localhost:8000/api/v1/health || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
