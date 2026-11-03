from datetime import datetime

from pydantic import BaseModel


class StatsRead(BaseModel):
    folders: int
    feeds: int
    feeds_with_error: int
    articles: int
    unread: int
    favorites: int
    last_synced_at: datetime | None
