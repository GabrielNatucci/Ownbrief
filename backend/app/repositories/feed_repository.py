from collections.abc import Mapping
from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import Depends
from sqlalchemy import ColumnElement, case, func, or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.article import Article
from app.models.feed import Feed


class FeedRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def list_with_counts(
        self,
        folder_id: UUID | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[tuple[Feed, int]]:
        """Return (feed, unread_count), optionally filtered by folder."""
        unread_count = func.coalesce(func.sum(case((Article.is_read.is_(False), 1), else_=0)), 0)
        stmt = (
            select(Feed, unread_count)
            .outerjoin(Article, Article.feed_id == Feed.id)
            .group_by(Feed.id)
            .order_by(Feed.title)
            .limit(limit)
            .offset(offset)
        )
        if folder_id is not None:
            stmt = stmt.where(Feed.folder_id == folder_id)

        rows = self.session.execute(stmt).all()
        return [(feed, int(unread)) for feed, unread in rows]

    def list_sync_candidates(self, cutoff: datetime) -> list[UUID]:
        stmt = select(Feed.id).where(self._due_for_sync(cutoff)).order_by(Feed.title, Feed.id)
        return list(self.session.scalars(stmt))

    def lock_for_sync(self, feed_id: UUID, cutoff: datetime) -> Feed | None:
        # Recheck eligibility inside the lock query. The earlier list may be stale.
        stmt = (
            select(Feed)
            .where(Feed.id == feed_id, self._due_for_sync(cutoff))
            .with_for_update(skip_locked=True)
            .execution_options(populate_existing=True)
        )
        return self.session.scalar(stmt)

    @staticmethod
    def _due_for_sync(cutoff: datetime) -> ColumnElement[bool]:
        last_attempt = func.coalesce(Feed.last_sync_attempt_at, Feed.last_synced_at)
        return or_(last_attempt.is_(None), last_attempt < cutoff)

    def get(self, feed_id: UUID) -> Feed | None:
        return self.session.get(Feed, feed_id)

    def get_by_url(self, url: str) -> Feed | None:
        return self.session.scalar(select(Feed).where(Feed.url == url))

    def create(
        self,
        *,
        title: str,
        url: str,
        site_url: str | None,
        description: str | None,
        folder_id: UUID | None,
    ) -> Feed:
        feed = Feed(
            title=title,
            url=url,
            site_url=site_url,
            description=description,
            folder_id=folder_id,
        )
        self.session.add(feed)
        self.session.flush()
        return feed

    def update(self, feed: Feed, changes: Mapping[str, object]) -> Feed:
        """Apply a partial update built from `FeedUpdate.model_dump(exclude_unset=True)`."""
        for field, value in changes.items():
            setattr(feed, field, value)
        self.session.flush()
        return feed

    def mark_synced(self, feed: Feed, synced_at: datetime) -> None:
        feed.last_synced_at = synced_at
        feed.last_sync_attempt_at = synced_at
        feed.last_error = None
        self.session.flush()

    def mark_failed(self, feed: Feed, error: str, attempted_at: datetime) -> None:
        feed.last_error = error
        feed.last_sync_attempt_at = attempted_at
        self.session.flush()

    def delete(self, feed: Feed) -> None:
        self.session.delete(feed)
        self.session.flush()


def get_feed_repository(db: Annotated[Session, Depends(get_db)]) -> FeedRepository:
    """FastAPI dependency factory."""
    return FeedRepository(db)


FeedRepositoryDep = Annotated[FeedRepository, Depends(get_feed_repository)]
