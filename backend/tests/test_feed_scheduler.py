import os
from collections.abc import Generator
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from threading import Event
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import create_engine, func, select, text
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings, settings
from app.core.database import Base, get_db
from app.main import create_app
from app.models.article import Article
from app.models.feed import Feed
from app.services import rss_service

BEFORE = datetime(2026, 12, 6, 8, 59, 59, tzinfo=UTC)
DUE = datetime(2026, 12, 6, 9, tzinfo=UTC)
NEXT_DAY = datetime(2026, 12, 7, 9, tzinfo=UTC)
HEALTHY = "https://healthy.test/rss"
BROKEN = "https://broken.test/rss"


def tick(sessions, now=DUE, *, config=None):
    from app.services.feed_scheduler import run_due_sync

    config = config or Settings(feed_sync_enabled=True)
    return run_due_sync(config, sessions, Event(), clock=lambda: now)


@pytest.mark.parametrize("hour,timezone", [("24:00", "UTC"), ("06:00", "Missing/Zone")])
def test_invalid_schedule_is_rejected(hour, timezone) -> None:
    with pytest.raises(ValidationError):
        Settings(feed_sync_time=hour, feed_sync_timezone=timezone)


@pytest.mark.parametrize("first_run", [DUE, DUE.replace(hour=12)])
def test_scheduled_refresh_uses_local_time_and_persists_attempts(
    engine, monkeypatch, sample_feed_bytes, first_run
) -> None:
    sessions = sessionmaker(engine, expire_on_commit=False)
    with sessions.begin() as db:
        db.add_all(
            [
                Feed(title="A broken feed", url=BROKEN),
                Feed(title="Healthy feed", url=HEALTHY),
            ]
        )
    calls = []

    def fetch(url):
        calls.append(url)
        if url == BROKEN:
            raise rss_service.FeedFetchError("timeout")
        return sample_feed_bytes

    monkeypatch.setattr(rss_service, "fetch_feed_bytes", fetch)
    assert tick(sessions, BEFORE) is None
    assert calls == []

    result = tick(sessions, first_run)
    assert (result.synced, result.failed, result.new_articles) == (1, 1, 2)

    # Simulate a new process using fresh sessions after the scheduled time.
    restarted = sessionmaker(engine, expire_on_commit=False)
    assert tick(restarted, DUE.replace(hour=13)).model_dump() == {
        "synced": 0,
        "failed": 0,
        "new_articles": 0,
    }
    assert calls == [BROKEN, HEALTHY]
    with restarted.begin() as db:
        feeds = {feed.url: feed for feed in db.scalars(select(Feed))}
        assert feeds[BROKEN].last_error == "timeout"
        assert feeds[BROKEN].last_synced_at is None
        assert feeds[HEALTHY].last_synced_at.replace(tzinfo=UTC) == first_run
        article = db.scalars(select(Article)).first()
        assert article is not None
        article.is_favorite = article.is_read = True
        article_id = article.id

    assert tick(restarted, NEXT_DAY).new_articles == 0
    assert calls == [BROKEN, HEALTHY, BROKEN, HEALTHY]
    with restarted() as db:
        article = db.get(Article, article_id)
        assert article.is_read and article.is_favorite


def test_custom_schedule_disabled_mode_and_existing_feed(engine, monkeypatch) -> None:
    sessions = sessionmaker(engine)
    with sessions.begin() as db:
        db.add(Feed(title="Already updated", url=HEALTHY, last_synced_at=DUE))
    calls = []
    monkeypatch.setattr(rss_service, "fetch_feed_bytes", calls.append)

    config = Settings(feed_sync_enabled=True, feed_sync_time="09:00", feed_sync_timezone="UTC")
    assert tick(sessions, BEFORE, config=config) is None
    assert tick(sessions, DUE, config=config).synced == 0
    config = Settings(feed_sync_enabled=False)

    def connect():
        pytest.fail("disabled schedule opened a database session")

    assert tick(connect, DUE, config=config) is None
    assert calls == []


def test_unexpected_failure_is_rolled_back_and_retried(
    engine, monkeypatch, sample_feed_bytes
) -> None:
    sessions = sessionmaker(engine)
    with sessions.begin() as db:
        db.add_all([Feed(title="A", url=BROKEN), Feed(title="B", url=HEALTHY)])
    calls = []

    def fetch(url):
        calls.append(url)
        if calls == [BROKEN]:
            raise RuntimeError("unexpected error")
        return sample_feed_bytes

    monkeypatch.setattr(rss_service, "fetch_feed_bytes", fetch)
    first = tick(sessions)
    assert (first.synced, first.failed, first.new_articles) == (1, 1, 2)
    retry = tick(sessions, DUE.replace(minute=1))
    assert (retry.synced, retry.failed, retry.new_articles) == (1, 0, 2)
    assert calls == [BROKEN, HEALTHY, BROKEN]


def test_lifespan_runs_and_stops_scheduler(monkeypatch) -> None:
    from app import main

    started, stopped = Event(), Event()

    def run(config, sessions, stop):
        started.set()
        if stop.wait(5):
            stopped.set()

    monkeypatch.setattr(settings, "feed_sync_enabled", True)
    monkeypatch.setattr(main, "run_scheduler", run)
    with TestClient(create_app()):
        assert started.wait(5)
    assert stopped.is_set()


@pytest.fixture
def postgres_sessions():
    url = os.environ.get("TEST_POSTGRES_URL")
    if not url:
        pytest.skip("TEST_POSTGRES_URL is required for PostgreSQL locking tests")
    schema = f"feed_scheduler_test_{uuid4().hex}"
    admin = create_engine(url)
    with admin.begin() as conn:
        conn.execute(text(f"CREATE SCHEMA {schema}"))
    engine = create_engine(url, connect_args={"options": f"-c search_path={schema}"})
    try:
        Base.metadata.create_all(engine)
        yield sessionmaker(engine, expire_on_commit=False)
    finally:
        engine.dispose()
        with admin.begin() as conn:
            conn.execute(text(f"DROP SCHEMA {schema} CASCADE"))
        admin.dispose()


@pytest.mark.parametrize("automatic_first", [True, False])
def test_postgres_prevents_concurrent_fetches(
    postgres_sessions, monkeypatch, sample_feed_bytes, automatic_first
) -> None:
    sessions = postgres_sessions
    with sessions.begin() as db:
        feed = Feed(title="Healthy feed", url=HEALTHY)
        db.add(feed)
    calls = []
    started, release = Event(), Event()

    def fetch(url):
        calls.append(url)
        if not started.is_set():
            started.set()
            if not release.wait(10):
                raise RuntimeError("test did not release feed fetch")
        return sample_feed_bytes

    monkeypatch.setattr(rss_service, "fetch_feed_bytes", fetch)
    monkeypatch.setattr(settings, "feed_sync_enabled", False)
    app = create_app()

    def get_session() -> Generator[Session, None, None]:
        with sessions() as db:
            yield db

    app.dependency_overrides[get_db] = get_session
    now = datetime.now(UTC)
    config = Settings(feed_sync_enabled=True, feed_sync_time="00:00", feed_sync_timezone="UTC")

    def automatic():
        return tick(sessions, now, config=config).synced

    with TestClient(app) as client, ThreadPoolExecutor(max_workers=1) as pool:

        def manual():
            response = client.post(f"/api/v1/feeds/{feed.id}/sync")
            assert response.status_code == 200
            return response.json()["synced"]

        worker = pool.submit(automatic if automatic_first else manual)
        try:
            assert started.wait(5)
            assert automatic() == 0  # independent scheduler with its own session
            assert manual() == 0
            assert client.post("/api/v1/feeds/sync").json() == {
                "synced": 0,
                "failed": 0,
                "new_articles": 0,
            }
        finally:
            release.set()
        assert worker.result(timeout=5) == 1

    assert automatic() == 0
    assert calls == [HEALTHY]
    with sessions() as db:
        assert len(db.scalars(select(Article)).all()) == 2


def test_postgres_retries_uncommitted_ingestion(
    postgres_sessions, monkeypatch, sample_feed_bytes
) -> None:
    from app.services import feed_service

    sessions = postgres_sessions
    with sessions.begin() as db:
        feed = Feed(title="Healthy feed", url=HEALTHY)
        db.add(feed)
    monkeypatch.setattr(rss_service, "fetch_feed_bytes", lambda url: sample_feed_bytes)
    ingest = feed_service.ingest_articles

    def interrupt_after_insert(db, feed_id, articles):
        assert ingest(db, feed_id, articles) == 2
        raise RuntimeError("interrupted before committing the feed update")

    with monkeypatch.context() as patch:
        patch.setattr(feed_service, "ingest_articles", interrupt_after_insert)
        assert tick(sessions).failed == 1

    with sessions() as db:
        assert db.scalar(select(func.count()).select_from(Article)) == 0
        assert db.get(Feed, feed.id).last_sync_attempt_at is None
    assert tick(sessions, DUE.replace(minute=1)).new_articles == 2
