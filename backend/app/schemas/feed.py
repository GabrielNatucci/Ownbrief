from datetime import datetime
from typing import Annotated, Any
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    HttpUrl,
    StringConstraints,
    model_validator,
)

FeedTitle = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class FeedCreate(BaseModel):
    url: HttpUrl
    folder_id: UUID | None = None
    title: FeedTitle | None = None


class FeedUpdate(BaseModel):
    title: FeedTitle | None = None
    folder_id: UUID | None = None

    @model_validator(mode="before")
    @classmethod
    def reject_null_title(cls, data: Any) -> Any:
        """`title: null` is invalid; only `folder_id: null` means "unlink"."""
        if isinstance(data, dict) and "title" in data and data["title"] is None:
            raise ValueError("title cannot be null")
        return data


class FeedRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    url: str
    site_url: str | None
    folder_id: UUID | None
    description: str | None
    last_synced_at: datetime | None
    last_error: str | None
    created_at: datetime


class FeedWithCounts(FeedRead):
    unread_count: int = 0


class FeedSyncRead(BaseModel):
    synced: int
    failed: int
    new_articles: int
    error: str | None = None


class FeedSyncAllRead(BaseModel):
    synced: int
    failed: int
    new_articles: int
