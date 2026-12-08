import logging
from collections.abc import Callable
from datetime import UTC, datetime, time, timedelta
from threading import Event
from zoneinfo import ZoneInfo

from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.repositories.feed_repository import FeedRepository
from app.repositories.feed_schedule_repository import FeedScheduleRepository
from app.repositories.folder_repository import FolderRepository
from app.schemas.feed import FeedSyncAllRead
from app.schemas.feed_schedule import FeedScheduleRead
from app.services.feed_schedule_service import FeedScheduleService
from app.services.feed_service import FeedService, utc_now

POLL_SECONDS = 30
logger = logging.getLogger("uvicorn.error").getChild("feed_scheduler")


def latest_due_cutoff(schedule: FeedScheduleRead, now: datetime) -> datetime | None:
    zone = ZoneInfo(schedule.timezone)
    local_day = now.astimezone(zone).date()
    times = tuple(time.fromisoformat(value) for value in schedule.times)
    # A skipped wall time can resolve to the following local day after a clock change.
    cutoffs = (
        datetime.combine(scheduled_day, local_time, zone).astimezone(UTC)
        for scheduled_day in (local_day, local_day - timedelta(days=1))
        if schedule.frequency == "daily" or scheduled_day.weekday() in schedule.weekdays
        for local_time in times
    )
    return max(
        (
            instant
            for instant in cutoffs
            if instant <= now and instant.astimezone(zone).date() == local_day
        ),
        default=None,
    )


def run_due_sync(
    config: Settings,
    sessions: sessionmaker[Session],
    stop: Event,
    *,
    clock: Callable[[], datetime] = utc_now,
) -> FeedSyncAllRead | None:
    if stop.is_set():
        return None
    with sessions() as db:
        schedule = FeedScheduleService(FeedScheduleRepository(db), db, config).get()
        if not schedule.enabled:
            return None
        cutoff = latest_due_cutoff(schedule, clock())
        if cutoff is None:
            return None
        service = FeedService(FeedRepository(db), FolderRepository(db), db, clock=clock)
        return service.sync_all(due_since=cutoff, stop=stop)


def run_scheduler(config: Settings, sessions: sessionmaker[Session], stop: Event) -> None:
    logger.info("Feed sync scheduler started (%s)", config.feed_sync_timezone)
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
