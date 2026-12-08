from typing import Annotated

from fastapi import Depends
from sqlalchemy.orm import Session

from app.core.config import Settings, settings
from app.core.database import get_db
from app.repositories.feed_schedule_repository import FeedScheduleRepository
from app.schemas.feed_schedule import FeedScheduleRead, FeedScheduleWrite


class FeedScheduleService:
    def __init__(self, repository: FeedScheduleRepository, session: Session, config: Settings):
        self.repository = repository
        self.session = session
        self.config = config

    def get(self) -> FeedScheduleRead:
        saved = self.repository.get()
        if saved is None:
            return FeedScheduleRead(
                enabled=self.config.feed_sync_enabled,
                frequency="daily",
                times=self.config.feed_sync_time.split(","),
                weekdays=[],
                timezone=self.config.feed_sync_timezone,
            )
        return FeedScheduleRead(
            enabled=saved.enabled,
            frequency=saved.frequency,
            times=saved.times,
            weekdays=saved.weekdays,
            timezone=self.config.feed_sync_timezone,
        )

    def save(self, schedule: FeedScheduleWrite) -> FeedScheduleRead:
        values = schedule.model_dump()
        self.repository.save(values)
        self.session.commit()
        return FeedScheduleRead(**values, timezone=self.config.feed_sync_timezone)


def get_feed_schedule_service(db: Annotated[Session, Depends(get_db)]) -> FeedScheduleService:
    return FeedScheduleService(FeedScheduleRepository(db), db, settings)


FeedScheduleServiceDep = Annotated[FeedScheduleService, Depends(get_feed_schedule_service)]
