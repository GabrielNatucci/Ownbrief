"""Test setup: offline suite running on a fresh in-memory SQLite per test."""

import os

# Must happen before importing the app: settings validate these on import.
os.environ["DATABASE_URL"] = "postgresql+psycopg://rss:rss@localhost:5432/rss_test"
os.environ["CORS_ORIGINS"] = "http://localhost:5173"
os.environ["FEED_SYNC_ENABLED"] = "false"

from collections.abc import Generator  # noqa: E402
from pathlib import Path  # noqa: E402

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import Engine, create_engine, event  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app import main  # noqa: E402
from app.core.database import Base, get_db  # noqa: E402

FIXTURES = Path(__file__).parent / "fixtures"


@pytest.fixture
def engine() -> Generator[Engine, None, None]:
    """Fresh in-memory database per test: no state leaks between tests."""
    engine = create_engine(
        "sqlite+pysqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(engine, "connect")
    def _enable_foreign_keys(dbapi_connection, _record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(engine)
    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture
def session(engine: Engine) -> Generator[Session, None, None]:
    with Session(engine, expire_on_commit=False) as db:
        yield db


@pytest.fixture
def client(session: Session, monkeypatch: pytest.MonkeyPatch) -> Generator[TestClient, None, None]:
    def override_get_db() -> Generator[Session, None, None]:
        yield session

    monkeypatch.setattr(main, "run_scheduler", lambda *_: None)
    main.app.dependency_overrides[get_db] = override_get_db
    with TestClient(main.app) as test_client:
        yield test_client
    main.app.dependency_overrides.clear()


@pytest.fixture
def sample_feed_bytes() -> bytes:
    return (FIXTURES / "sample_feed.xml").read_bytes()
