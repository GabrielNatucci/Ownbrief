from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, model_validator


class ArticleRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    feed_id: UUID
    title: str
    link: str
    guid: str
    description: str | None
    author: str | None
    content: str | None
    published_at: datetime
    is_read: bool
    read_revision: int
    is_favorite: bool
    created_at: datetime


class ArticleListRead(BaseModel):
    items: list[ArticleRead]
    total: int
    limit: int
    offset: int
    has_more: bool


class MarkReadRequest(BaseModel):
    is_read: bool


class MarkFavoriteRequest(BaseModel):
    is_favorite: bool


class MarkAllReadRequest(BaseModel):
    feed_id: UUID | None = None
    folder_id: UUID | None = None
    article_ids: list[UUID] | None = None

    @model_validator(mode="after")
    def require_scope(self) -> "MarkAllReadRequest":
        """Never mark everything implicitly."""
        if self.feed_id is None and self.folder_id is None and not self.article_ids:
            raise ValueError("provide feed_id, folder_id or article_ids")
        return self


class MarkAllReadResponse(BaseModel):
    updated: int
    updated_article_ids: list[UUID]
    updated_article_revisions: dict[UUID, int]
