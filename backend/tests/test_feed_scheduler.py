import os
import subprocess
import sys
from collections.abc import Generator
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from pathlib import Path
from threading import Barrier, Event
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import create_engine, func, select, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker

from app.core.config import Settings, settings
from app.main import create_app
from app.models.article import Article
from app.models.feed import Feed
from app.models.feed_schedule import FeedSchedule
from app.repositories.feed_schedule_repository import FeedScheduleRepository
from app.schemas.feed_schedule import FeedScheduleWrite
from app.services import rss_service
from app.services.feed_schedule_service import FeedScheduleService
from app.services.feed_scheduler import run_due_sync
from app.services.feed_service import FeedService, get_feed_service

BEFORE = datetime(2026, 12, 6, 8, 59, 59, tzinfo=UTC)
DUE = datetime(2026, 12, 6, 9, tzinfo=UTC)
EVENING = datetime(2026, 12, 6, 21, tzinfo=UTC)
NEXT_DAY = datetime(2026, 12, 7, 9, tzinfo=UTC)
HEALTHY = "https://healthy.test/rss"
BROKEN = "https://broken.test/rss"


@pytest.fixture(autouse=True)
def isolate_schedule_settings(monkeypatch):
    monkeypatch.delenv("FEED_SYNC_TIME", raising=False)
    monkeypatch.delenv("FEED_SYNC_TIMEZONE", raising=False)


def tick(sessions, now=DUE, *, config=None):
    config = config or Settings(feed_sync_enabled=True, _env_file=None)
    return run_due_sync(config, sessions, Event(), clock=lambda: now)


@pytest.mark.parametrize(
    "hour,timezone",
    [
        ("24:00", "UTC"),
        ("06:00", "Missing/Zone"),
        ("", "UTC"),
        ("6:00,18:00", "UTC"),
        ("06:00,18:00,", "UTC"),
        ("06:00,18:60", "UTC"),
    ],
)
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

    assert tick(restarted, EVENING - timedelta(seconds=1)).synced == 0
    result = tick(restarted, EVENING)
    assert (result.synced, result.failed, result.new_articles) == (1, 1, 0)
    assert tick(sessions, EVENING + timedelta(seconds=1)).synced == 0
    assert calls == [BROKEN, HEALTHY, BROKEN, HEALTHY]

    assert tick(restarted, NEXT_DAY).new_articles == 0
    assert calls == [BROKEN, HEALTHY, BROKEN, HEALTHY, BROKEN, HEALTHY]
    with restarted() as db:
        article = db.get(Article, article_id)
        assert article.is_read and article.is_favorite


def test_restart_coalesces_missed_times_and_waits_after_local_midnight(
    engine, monkeypatch, sample_feed_bytes
) -> None:
    sessions = sessionmaker(engine)
    with sessions.begin() as db:
        db.add(Feed(title="Pending", url=HEALTHY, last_synced_at=DUE - timedelta(days=3)))
    calls = []

    def fetch(url):
        calls.append(url)
        return sample_feed_bytes

    monkeypatch.setattr(rss_service, "fetch_feed_bytes", fetch)
    restart_at = EVENING + timedelta(hours=4)  # 22:00 local, already tomorrow in UTC
    assert tick(sessions, restart_at).synced == 1
    restarted = sessionmaker(engine)
    assert tick(restarted, restart_at + timedelta(minutes=1)).synced == 0
    assert tick(restarted, NEXT_DAY - timedelta(hours=6)) is None  # Local midnight
    assert tick(restarted, NEXT_DAY).synced == 1
    assert calls == [HEALTHY, HEALTHY]


def test_custom_times_are_sorted_and_use_the_local_day_in_configured_zone(
    engine, monkeypatch, sample_feed_bytes
) -> None:
    monkeypatch.setenv("FEED_SYNC_TIME", " 18:00, 06:00,18:00 ")
    config = Settings(feed_sync_enabled=True, feed_sync_timezone="Asia/Tokyo", _env_file=None)
    assert config.feed_sync_time == "06:00,18:00"
    sessions = sessionmaker(engine)
    with sessions.begin() as db:
        db.add(Feed(title="Pending", url=HEALTHY))
    monkeypatch.setattr(rss_service, "fetch_feed_bytes", lambda url: sample_feed_bytes)

    morning = datetime(2026, 12, 5, 21, tzinfo=UTC)  # 06:00 on Dec 6 in Tokyo
    evening = datetime(2026, 12, 6, 9, tzinfo=UTC)
    assert tick(sessions, morning - timedelta(seconds=1), config=config) is None
    assert tick(sessions, morning, config=config).synced == 1
    assert tick(sessions, evening - timedelta(seconds=1), config=config).synced == 0
    assert tick(sessions, evening, config=config).synced == 1
    assert tick(sessions, evening + timedelta(seconds=1), config=config).synced == 0


@pytest.mark.parametrize(
    "first_cutoff,later_poll",
    [
        # Spring: missing 02:30 runs at 03:30 local (07:30 UTC).
        (datetime(2026, 3, 8, 7, 30, tzinfo=UTC), datetime(2026, 3, 8, 8, tzinfo=UTC)),
        # Fall: repeated 01:30 runs once, at its first occurrence (05:30 UTC).
        (datetime(2026, 11, 1, 5, 30, tzinfo=UTC), datetime(2026, 11, 1, 6, 30, tzinfo=UTC)),
    ],
)
def test_dst_transition_uses_the_utc_instant_of_each_local_time(
    engine, monkeypatch, sample_feed_bytes, first_cutoff, later_poll
) -> None:
    spring = first_cutoff.month == 3
    config = Settings(
        feed_sync_enabled=True,
        feed_sync_time="02:30,18:00" if spring else "01:30,18:00",
        feed_sync_timezone="America/New_York",
    )
    sessions = sessionmaker(engine)
    with sessions.begin() as db:
        db.add(Feed(title="Pending", url=HEALTHY))
    monkeypatch.setattr(rss_service, "fetch_feed_bytes", lambda url: sample_feed_bytes)
    assert tick(sessions, first_cutoff - timedelta(seconds=1), config=config) is None
    assert tick(sessions, first_cutoff, config=config).synced == 1
    assert tick(sessions, later_poll, config=config).synced == 0


@pytest.mark.parametrize("weekly", [False, True])
def test_dst_time_shifted_past_midnight_runs_on_its_effective_local_day(
    engine, monkeypatch, sample_feed_bytes, weekly
) -> None:
    config = Settings(
        feed_sync_enabled=True,
        feed_sync_time="23:30",
        feed_sync_timezone="America/Nuuk",
    )
    sessions = sessionmaker(engine)
    with sessions.begin() as db:
        db.add(Feed(title="Pending", url=HEALTHY))
        if weekly:
            FeedScheduleRepository(db).save(
                {"enabled": True, "frequency": "weekly", "times": ["23:30"], "weekdays": [5]}
            )
    monkeypatch.setattr(rss_service, "fetch_feed_bytes", lambda url: sample_feed_bytes)

    # March 28 at 23:30 is skipped and resolves to March 29 at 00:30 local.
    shifted = datetime(2026, 3, 29, 1, 30, tzinfo=UTC)
    regular = datetime(2026, 3, 30, 0, 30, tzinfo=UTC)
    assert tick(sessions, shifted - timedelta(seconds=1), config=config) is None
    assert tick(sessions, shifted, config=config).synced == 1
    restarted = sessionmaker(engine)
    assert tick(restarted, shifted + timedelta(hours=2), config=config).synced == 0
    if weekly:
        assert tick(restarted, regular, config=config).synced == 0
        assert tick(restarted, regular + timedelta(minutes=30), config=config) is None
    else:
        assert tick(restarted, regular, config=config).synced == 1


def test_custom_schedule_disabled_mode_and_existing_feed(engine, monkeypatch) -> None:
    sessions = sessionmaker(engine)
    with sessions.begin() as db:
        db.add(Feed(title="Already updated", url=HEALTHY, last_synced_at=DUE))
    calls = []
    monkeypatch.setattr(rss_service, "fetch_feed_bytes", calls.append)

    config = Settings(feed_sync_enabled=True, feed_sync_time="09:00", feed_sync_timezone="UTC")
    assert tick(sessions, BEFORE, config=config) is None
    assert tick(sessions, DUE, config=config).synced == 0
    assert tick(sessions, EVENING, config=config).synced == 0
    config = Settings(feed_sync_enabled=False)

    assert tick(sessions, DUE, config=config) is None
    assert calls == []


def test_scheduler_picks_up_saved_changes_on_the_next_tick(
    client, engine, monkeypatch, sample_feed_bytes
) -> None:
    sessions = sessionmaker(engine)
    with sessions.begin() as db:
        db.add(Feed(title="Pending", url=HEALTHY))
    calls = []

    def fetch(url):
        calls.append(url)
        return sample_feed_bytes

    monkeypatch.setattr(rss_service, "fetch_feed_bytes", fetch)
    monkeypatch.setattr(settings, "feed_sync_timezone", "America/Sao_Paulo")
    config = Settings(feed_sync_enabled=False, _env_file=None)
    path = "/api/v1/feed-schedule"
    weekly = {"enabled": True, "frequency": "weekly", "times": ["06:00", "23:00"], "weekdays": [6]}
    assert tick(sessions, DUE, config=config) is None
    assert client.put(path, json=weekly).status_code == 200
    assert tick(sessions, BEFORE, config=config) is None
    assert tick(sessions, DUE, config=config).synced == 1

    late_sunday = datetime(2026, 12, 7, 2, tzinfo=UTC)  # 23:00 Sunday in São Paulo
    assert client.put(path, json={**weekly, "enabled": False}).status_code == 200
    assert tick(sessions, late_sunday, config=config) is None
    assert client.put(path, json=weekly).status_code == 200
    restarted = sessionmaker(engine)
    assert tick(restarted, late_sunday, config=config).synced == 1
    assert tick(restarted, late_sunday + timedelta(minutes=30), config=config).synced == 0
    assert tick(restarted, NEXT_DAY, config=config) is None
    assert calls == [HEALTHY, HEALTHY]


@pytest.mark.parametrize("due", [DUE, EVENING])
def test_unexpected_failure_is_rolled_back_and_retried(
    engine, monkeypatch, sample_feed_bytes, due
) -> None:
    sessions = sessionmaker(engine)
    with sessions.begin() as db:
        last_attempt = due - timedelta(hours=1)
        db.add_all(
            [
                Feed(title="A", url=BROKEN, last_sync_attempt_at=last_attempt),
                Feed(title="B", url=HEALTHY, last_sync_attempt_at=last_attempt),
            ]
        )
    calls = []

    def fetch(url):
        calls.append(url)
        if calls == [BROKEN]:
            raise RuntimeError("unexpected error")
        return sample_feed_bytes

    monkeypatch.setattr(rss_service, "fetch_feed_bytes", fetch)
    first = tick(sessions, due)
    assert (first.synced, first.failed, first.new_articles) == (1, 1, 2)
    retry = tick(sessions, due + timedelta(minutes=1))
    assert (retry.synced, retry.failed, retry.new_articles) == (1, 0, 2)
    assert calls == [BROKEN, HEALTHY, BROKEN]


def test_lifespan_runs_and_stops_scheduler(monkeypatch) -> None:
    from app import main

    started, stopped = Event(), Event()

    def run(config, sessions, stop):
        started.set()
        if stop.wait(5):
            stopped.set()

    monkeypatch.setattr(settings, "feed_sync_enabled", False)
    monkeypatch.setattr(main, "run_scheduler", run)
    with TestClient(create_app()):
        assert started.wait(5)
    assert stopped.is_set()


def test_stop_during_evening_batch_resumes_only_pending_feeds(
    engine, monkeypatch, sample_feed_bytes
) -> None:
    sessions = sessionmaker(engine)
    with sessions.begin() as db:
        db.add_all(
            [
                Feed(title="First", url=HEALTHY, last_sync_attempt_at=DUE),
                Feed(title="Second", url=BROKEN, last_sync_attempt_at=DUE),
            ]
        )
    stop = Event()
    calls = []

    def fetch(url):
        calls.append(url)
        stop.set()
        return sample_feed_bytes

    monkeypatch.setattr(rss_service, "fetch_feed_bytes", fetch)
    config = Settings(feed_sync_enabled=True, _env_file=None)
    assert run_due_sync(config, sessions, stop, clock=lambda: EVENING).synced == 1
    assert calls == [HEALTHY]
    restarted = sessionmaker(engine)
    assert tick(restarted, EVENING + timedelta(seconds=30)).synced == 1
    assert calls == [HEALTHY, BROKEN]


def migration_config() -> Config:
    config = Config()
    config.set_main_option("script_location", str(Path(__file__).resolve().parents[1] / "alembic"))
    return config


@pytest.fixture
def postgres_sessions(monkeypatch):
    url = os.environ.get("TEST_POSTGRES_URL")
    if not url:
        pytest.skip("TEST_POSTGRES_URL is required for PostgreSQL locking tests")
    base_url = make_url(url)
    schema = f"feed_scheduler_test_{uuid4().hex}"
    admin = create_engine(base_url.update_query_dict({"options": "-csearch_path=pg_catalog"}))
    with admin.begin() as conn:
        conn.execute(text(f"CREATE SCHEMA {schema}"))
    # Pin search_path in the URL used by Alembic, sessions, and worker subprocesses.
    scoped_url = base_url.update_query_dict({"options": f"-csearch_path={schema}"})
    scoped_dsn = scoped_url.render_as_string(hide_password=False)
    monkeypatch.setenv("TEST_POSTGRES_URL", scoped_dsn)
    monkeypatch.setattr(settings, "database_url", scoped_dsn)
    engine = create_engine(scoped_url)
    try:
        with engine.connect() as conn:
            if conn.scalar(text("SELECT current_schema()")) != schema:
                pytest.fail("PostgreSQL session is outside the disposable test schema")
        command.upgrade(migration_config(), "head")
        yield sessionmaker(engine, expire_on_commit=False)
    finally:
        engine.dispose()
        with admin.begin() as conn:
            conn.execute(text(f"DROP SCHEMA {schema} CASCADE"))
        admin.dispose()


def test_postgres_fixture_ignores_url_search_path(monkeypatch, request) -> None:
    raw_url = os.environ.get("TEST_POSTGRES_URL")
    if not raw_url:
        pytest.skip("TEST_POSTGRES_URL is required for PostgreSQL locking tests")
    decoy = f"feed_scheduler_decoy_{uuid4().hex}"
    url = make_url(raw_url)
    probe = create_engine(url, connect_args={"options": "-csearch_path=pg_catalog"})
    with probe.begin() as conn:
        conn.execute(text(f"CREATE SCHEMA {decoy}"))

    def drop_decoy() -> None:
        with probe.begin() as conn:
            conn.execute(text(f"DROP SCHEMA {decoy} CASCADE"))
        probe.dispose()

    request.addfinalizer(drop_decoy)
    # Keep the literal '=' in the URI so libpq can parse it without Alembic's '%' escaping.
    conflicting_url = url.update_query_dict({"options": f"-csearch_path={decoy}"})
    monkeypatch.setenv(
        "TEST_POSTGRES_URL",
        conflicting_url.render_as_string(hide_password=False).replace("%3D", "="),
    )
    sessions = request.getfixturevalue("postgres_sessions")
    with probe.connect() as conn:
        assert conn.scalar(text("SELECT to_regclass(:name)"), {"name": f"{decoy}.feeds"}) is None
    with sessions() as db:
        assert db.scalar(text("SELECT current_schema()")).startswith("feed_scheduler_test_")
        assert db.scalar(text("SELECT to_regclass('feeds')")) is not None


def test_postgres_concurrent_schedule_saves_share_one_row(postgres_sessions) -> None:
    sessions = postgres_sessions
    simultaneous = Barrier(2)
    left = FeedScheduleWrite(enabled=True, frequency="daily", times=["06:00"], weekdays=[])
    right = FeedScheduleWrite(enabled=False, frequency="weekly", times=["18:00"], weekdays=[0])

    def save(payload):
        with sessions() as db:
            service = FeedScheduleService(FeedScheduleRepository(db), db, settings)
            simultaneous.wait(timeout=5)
            return service.save(payload).model_dump(exclude={"timezone"})

    with ThreadPoolExecutor(max_workers=2) as pool:
        saved = list(pool.map(save, (left, right)))
    assert saved == [left.model_dump(), right.model_dump()]
    with sessions() as db:
        assert db.scalar(select(func.count()).select_from(FeedSchedule)) == 1
        service = FeedScheduleService(FeedScheduleRepository(db), db, settings)
        assert service.get().model_dump(exclude={"timezone"}) in saved


@pytest.mark.parametrize("automatic_first", [True, False])
def test_postgres_prevents_concurrent_fetches(
    postgres_sessions, monkeypatch, sample_feed_bytes, automatic_first
) -> None:
    sessions = postgres_sessions
    with sessions.begin() as db:
        feed = Feed(title="Healthy feed", url=HEALTHY, last_sync_attempt_at=DUE)
        db.add(feed)
        FeedScheduleRepository(db).save(
            {"enabled": True, "frequency": "weekly", "times": ["18:00"], "weekdays": [6]}
        )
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
    monkeypatch.setattr("app.main.run_scheduler", lambda *_: None)
    app = create_app()

    def service() -> Generator[FeedService, None, None]:
        with sessions() as db:
            feed_service = get_feed_service(db)
            feed_service.clock = lambda: EVENING
            yield feed_service

    app.dependency_overrides[get_feed_service] = service

    def automatic():
        return tick(sessions, EVENING).synced

    with TestClient(app) as client, ThreadPoolExecutor(max_workers=1) as pool:

        def manual():
            response = client.post(f"/api/v1/feeds/{feed.id}/sync")
            assert response.status_code == 200
            return response.json()["synced"]

        worker = pool.submit(automatic if automatic_first else manual)
        try:
            assert started.wait(5)
            # A separate Python process shares only the PostgreSQL state.
            subprocess.run(
                [
                    sys.executable,
                    "-c",
                    """
import os
import sys
from datetime import datetime
from threading import Event

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import Settings
from app.services import rss_service
from app.services.feed_scheduler import run_due_sync

def unexpected_fetch(url):
    raise AssertionError(f"Feed already locked: {url}")

rss_service.fetch_feed_bytes = unexpected_fetch
config = Settings(feed_sync_enabled=True, _env_file=None)
sessions = sessionmaker(create_engine(os.environ["TEST_POSTGRES_URL"]))
result = run_due_sync(config, sessions, Event(), clock=lambda: datetime.fromisoformat(sys.argv[1]))
assert result.model_dump() == {"synced": 0, "failed": 0, "new_articles": 0}, result
""",
                    EVENING.isoformat(),
                ],
                cwd=Path(__file__).resolve().parents[1],
                check=True,
                timeout=8,
            )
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


def test_postgres_migrated_feed_retains_its_morning_sync(
    postgres_sessions, monkeypatch, sample_feed_bytes
) -> None:
    sessions = postgres_sessions
    migration = migration_config()
    command.downgrade(migration, "0004_add_article_author_content")
    feed_id = uuid4()
    with sessions.begin() as db:
        db.execute(
            text(
                "INSERT INTO feeds (id, title, url, last_synced_at) VALUES (:id, :title, :url, :at)"
            ),
            {"id": feed_id, "title": "Legacy feed", "url": HEALTHY, "at": DUE},
        )
    command.upgrade(migration, "head")

    monkeypatch.setattr(rss_service, "fetch_feed_bytes", lambda url: sample_feed_bytes)
    with sessions() as db:
        feed = db.get(Feed, feed_id)
        assert feed.last_synced_at == DUE
        assert feed.last_sync_attempt_at is None
    assert tick(sessions, DUE).synced == 0
    assert tick(sessions, EVENING).synced == 1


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
