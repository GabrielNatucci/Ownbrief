from sqlalchemy import JSON, CheckConstraint, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class FeedSchedule(Base):
    __tablename__ = "feed_schedule"
    __table_args__ = (CheckConstraint("id = 1", name="ck_feed_schedule_singleton"),)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    enabled: Mapped[bool]
    frequency: Mapped[str] = mapped_column(String(6))
    times: Mapped[list[str]] = mapped_column(JSON)
    weekdays: Mapped[list[int]] = mapped_column(JSON)
