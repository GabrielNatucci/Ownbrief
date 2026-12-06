import logging
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from threading import Event
from zoneinfo import ZoneInfo

from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.repositories.feed_repository import FeedRepository
from app.repositories.folder_repository import FolderRepository
from app.schemas.feed import FeedSyncAllRead
from app.services.feed_service import FeedService, utc_now

POLL_SECONDS = 30
logger = logging.getLogger("uvicorn.error").getChild("feed_scheduler")


def run_due_sync(
    config: Settings,
    sessions: sessionmaker[Session],
    stop: Event,
    *,
    clock: Callable[[], datetime] = utc_now,
) -> FeedSyncAllRead | None:
    if not config.feed_sync_enabled or stop.is_set():
        return None

    now = clock()
    zone = ZoneInfo(config.feed_sync_timezone)
    local_day = now.astimezone(zone).date()
    # A skipped wall time can resolve to the following local day after a clock change.
    cutoffs = (
        datetime.combine(scheduled_day, local_time, zone).astimezone(UTC)
        for scheduled_day in (local_day, local_day - timedelta(days=1))
        for local_time in config.feed_sync_local_times
    )
    cutoff = max(
        (
            instant
            for instant in cutoffs
            if instant <= now and instant.astimezone(zone).date() == local_day
        ),
        default=None,
    )
    if cutoff is None:
        return None

    with sessions() as db:
        service = FeedService(FeedRepository(db), FolderRepository(db), db, clock=clock)
        return service.sync_all(due_since=cutoff, stop=stop)


def run_scheduler(config: Settings, sessions: sessionmaker[Session], stop: Event) -> None:
    logger.info(
        "Daily feed sync enabled at %s %s", config.feed_sync_time, config.feed_sync_timezone
    )
    while not stop.is_set():
        try:
            result = run_due_sync(config, sessions, stop)
            if result is not None and (result.synced or result.failed):
                logger.info(
                    "Scheduled feed sync: %d synced, %d failed, %d new articles",
                    result.synced,
                    result.failed,
                    result.new_articles,
                )
        except Exception:
            logger.exception("Scheduled feed sync could not complete")
        stop.wait(POLL_SECONDS)
