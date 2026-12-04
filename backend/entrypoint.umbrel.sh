#!/bin/sh
set -eu

password=$(cat /run/secrets/postgres_password)
# O formato gerado no guia é seguro para uma URL do SQLAlchemy e para o Alembic.
case "$password" in
    *[!0123456789abcdef]*) valid_password=false ;;
    *) valid_password=true ;;
esac
if [ "$valid_password" = false ] || [ "${#password}" -ne 64 ]; then
    echo "OWNBRIEF_DB_PASSWORD deve ter 64 caracteres hexadecimais minúsculos." >&2
    exit 1
fi

export DATABASE_URL="postgresql+psycopg://${POSTGRES_USER}:${password}@db:5432/${POSTGRES_DB}"
exec sh /app/entrypoint.sh
