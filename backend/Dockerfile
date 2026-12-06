# syntax=docker/dockerfile:1

ARG PYTHON_IMAGE=python:3.12-slim
FROM ${PYTHON_IMAGE}

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    POETRY_VIRTUALENVS_CREATE=false \
    POETRY_NO_INTERACTION=1 \
    PIP_DEFAULT_TIMEOUT=120 \
    PIP_RETRIES=10 \
    POETRY_REQUESTS_TIMEOUT=120

WORKDIR /app

# Provides IANA timezone data for Python's zoneinfo on slim images.
RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends tzdata \
    && rm -rf /var/lib/apt/lists/*

# Cache mounts keep the downloaded wheels around, so a retried build resumes
# instead of re-downloading everything when PyPI is slow.
RUN --mount=type=cache,target=/root/.cache/pip \
    pip install "poetry==2.5.1"

COPY pyproject.toml poetry.lock ./
RUN --mount=type=cache,target=/root/.cache/pypoetry \
    --mount=type=cache,target=/root/.cache/pip \
    poetry install --only main --no-root --no-ansi

COPY . .

EXPOSE 8000

CMD ["sh", "/app/entrypoint.sh"]
