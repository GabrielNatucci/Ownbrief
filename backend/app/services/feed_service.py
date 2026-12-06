import logging
from collections.abc import Callable
from datetime import UTC, datetime
from threading import Event
from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.feed import Feed
from app.repositories.feed_repository import FeedRepository
from app.repositories.folder_repository import FolderRepository
from app.schemas.feed import (
    FeedCreate,
    FeedRead,
    FeedSyncAllRead,
    FeedSyncRead,
    FeedUpdate,
    FeedWithCounts,
)
from app.services.rss_service import (
    FeedFetchError,
    InvalidFeedError,
    ParsedFeed,
    fetch_and_parse,
    ingest_articles,
)

MAX_ERROR_LENGTH = 500
logger = logging.getLogger(__name__)


def utc_now() -> datetime:
    return datetime.now(UTC)


class FeedService:
    def __init__(
        self,
        repository: FeedRepository,
        folders: FolderRepository,
        session: Session,
        *,
        clock: Callable[[], datetime] = utc_now,
    ) -> None:
        self.repository = repository
        self.folders = folders
        self.session = session
        self.clock = clock

    def list_feeds(
        self,
        folder_id: UUID | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[FeedWithCounts]:
        return [
            FeedWithCounts(
                **FeedRead.model_validate(feed).model_dump(),
                unread_count=unread_count,
            )
            for feed, unread_count in self.repository.list_with_counts(
                folder_id, limit=limit, offset=offset
            )
        ]

    def get_feed(self, feed_id: UUID) -> FeedRead:
        return FeedRead.model_validate(self._get_or_404(feed_id))

    def create_feed(self, data: FeedCreate) -> FeedRead:
        """Fetch and ingest on creation; nothing is persisted if the feed is invalid."""
        url = str(data.url)
        if self.repository.get_by_url(url) is not None:
            raise self._url_conflict(url)
        if data.folder_id is not None:
            self._ensure_folder(data.folder_id)

        parsed = self._fetch_and_parse(url)

        try:
            feed = self.repository.create(
                title=data.title or parsed.title,
                url=url,
                site_url=parsed.site_url,
                description=parsed.description,
                folder_id=data.folder_id,
            )
            ingest_articles(self.session, feed.id, parsed.articles)
            self.repository.mark_synced(feed, self.clock())
            self.session.commit()
        except IntegrityError as exc:
            self.session.rollback()
            raise self._url_conflict(url) from exc

        return FeedRead.model_validate(feed)

    def update_feed(self, feed_id: UUID, data: FeedUpdate) -> FeedRead:
        feed = self._get_or_404(feed_id)

        changes = data.model_dump(exclude_unset=True)
        folder_id = changes.get("folder_id")
        if folder_id is not None:
            self._ensure_folder(folder_id)

        self.repository.update(feed, changes)
        self.session.commit()
        return FeedRead.model_validate(feed)

    def delete_feed(self, feed_id: UUID) -> None:
        feed = self._get_or_404(feed_id)
        self.repository.delete(feed)
        self.session.commit()

    def sync_feed(self, feed_id: UUID) -> FeedSyncRead:
        started_at = self.clock()
        self._get_or_404(feed_id)
        return self._sync_candidate(feed_id, started_at) or FeedSyncRead(
            synced=0, failed=0, new_articles=0
        )

    def sync_all(
        self, *, due_since: datetime | None = None, stop: Event | None = None
    ) -> FeedSyncAllRead:
        """Sync every feed independently: one failure never aborts the batch."""
        cutoff = due_since or self.clock()
        synced = failed = new_articles = 0

        for feed_id in self.repository.list_sync_candidates(cutoff):
            if stop is not None and stop.is_set():
                break
            try:
                result = self._sync_candidate(feed_id, cutoff)
            except Exception:
                self.session.rollback()
                logger.exception("Feed sync rolled back for feed %s", feed_id)
                failed += 1
                continue
            if result is not None:
                synced += result.synced
                failed += result.failed
                new_articles += result.new_articles

        return FeedSyncAllRead(synced=synced, failed=failed, new_articles=new_articles)

    def _sync_candidate(self, feed_id: UUID, cutoff: datetime) -> FeedSyncRead | None:
        feed = self.repository.lock_for_sync(feed_id, cutoff)
        if feed is None:
            self.session.rollback()
            return None
        return self._sync(feed)

    def _sync(self, feed: Feed) -> FeedSyncRead:
        """A failure is persisted as feed state, not raised."""
        try:
            parsed = fetch_and_parse(feed.url)
        except (FeedFetchError, InvalidFeedError) as exc:
            message = str(exc)[:MAX_ERROR_LENGTH]
            self.repository.mark_failed(feed, message, self.clock())
            self.session.commit()
            return FeedSyncRead(synced=0, failed=1, new_articles=0, error=message)

        new_articles = ingest_articles(self.session, feed.id, parsed.articles)
        self.repository.mark_synced(feed, self.clock())
        self.session.commit()
        return FeedSyncRead(synced=1, failed=0, new_articles=new_articles)

    def _fetch_and_parse(self, url: str) -> ParsedFeed:
        try:
            return fetch_and_parse(url)
        except (FeedFetchError, InvalidFeedError) as exc:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc

    def _ensure_folder(self, folder_id: UUID) -> None:
        if self.folders.get(folder_id) is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Folder not found")

    def _get_or_404(self, feed_id: UUID) -> Feed:
        feed = self.repository.get(feed_id)
        if feed is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Feed not found")
        return feed

    @staticmethod
    def _url_conflict(url: str) -> HTTPException:
        return HTTPException(
            status.HTTP_409_CONFLICT,
            f"A feed with URL '{url}' already exists",
        )


def get_feed_service(db: Annotated[Session, Depends(get_db)]) -> FeedService:
    return FeedService(FeedRepository(db), FolderRepository(db), db)


FeedServiceDep = Annotated[FeedService, Depends(get_feed_service)]
