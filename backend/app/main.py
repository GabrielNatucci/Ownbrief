import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from threading import Event
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.database import SessionLocal, get_db
from app.core.errors import register_error_handlers
from app.schemas.health import HealthRead
from app.services.feed_scheduler import run_scheduler


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    if not settings.feed_sync_enabled:
        yield
        return

    stop = Event()
    worker = asyncio.create_task(asyncio.to_thread(run_scheduler, settings, SessionLocal, stop))
    try:
        yield
    finally:
        stop.set()
        await worker


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.project_name,
        version=settings.version,
        docs_url="/docs",
        openapi_url="/openapi.json",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["*"],
    )

    register_error_handlers(app)
    app.include_router(api_router, prefix=settings.api_v1_prefix)

    @app.get(
        "/health",
        tags=["health"],
        response_model=HealthRead,
        responses={status.HTTP_503_SERVICE_UNAVAILABLE: {"description": "Database unavailable"}},
    )
    def health(db: Annotated[Session, Depends(get_db)]) -> HealthRead:
        """Readiness probe: also proves the database answers."""
        try:
            db.execute(text("SELECT 1"))
        except SQLAlchemyError as exc:
            raise HTTPException(
                status.HTTP_503_SERVICE_UNAVAILABLE, "database unavailable"
            ) from exc

        return HealthRead(status="ok", version=settings.version, database="ok")

    return app


app = create_app()
