#!/bin/sh
set -eu

echo "==> alembic upgrade head"
alembic upgrade head

LOG_LEVEL_LOWER=$(echo "${LOG_LEVEL:-info}" | tr '[:upper:]' '[:lower:]')

echo "==> starting api (log level: $LOG_LEVEL_LOWER)"
exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --log-level "$LOG_LEVEL_LOWER"
