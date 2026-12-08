from sqlalchemy.dialects.postgresql import insert as postgres_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from app.models.feed_schedule import FeedSchedule

SCHEDULE_ID = 1


class FeedScheduleRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def get(self) -> FeedSchedule | None:
        return self.session.get(FeedSchedule, SCHEDULE_ID)

    def save(self, values: dict[str, object]) -> None:
        # Concurrent first saves and edits all replace the same row atomically.
        insert = (
            sqlite_insert if self.session.get_bind().dialect.name == "sqlite" else postgres_insert
        )
        statement = insert(FeedSchedule).values(id=SCHEDULE_ID, **values)
        self.session.execute(statement.on_conflict_do_update(index_elements=["id"], set_=values))
