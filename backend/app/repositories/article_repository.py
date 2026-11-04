from datetime import datetime
from typing import Annotated, Any, cast
from uuid import UUID

from fastapi import Depends
from sqlalchemy import ColumnElement, func, or_, select, update
from sqlalchemy.engine import CursorResult
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.article import Article
from app.models.feed import Feed


class ArticleRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def list_articles(
        self,
        *,
        feed_id: UUID | None = None,
        folder_id: UUID | None = None,
        is_read: bool | None = None,
        is_favorite: bool | None = None,
        q: str | None = None,
        published_since: datetime | None = None,
        published_until: datetime | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[Article]:
        conditions = self._conditions(
            feed_id=feed_id,
            folder_id=folder_id,
            is_read=is_read,
            is_favorite=is_favorite,
            q=q,
            published_since=published_since,
            published_until=published_until,
        )
        stmt = (
            select(Article)
            .where(*conditions)
            .order_by(Article.published_at.desc(), Article.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        return list(self.session.scalars(stmt))

    def count_articles(
        self,
        *,
        feed_id: UUID | None = None,
        folder_id: UUID | None = None,
        is_read: bool | None = None,
        is_favorite: bool | None = None,
        q: str | None = None,
        published_since: datetime | None = None,
        published_until: datetime | None = None,
    ) -> int:
        conditions = self._conditions(
            feed_id=feed_id,
            folder_id=folder_id,
            is_read=is_read,
            is_favorite=is_favorite,
            q=q,
            published_since=published_since,
            published_until=published_until,
        )
        stmt = select(func.count()).select_from(Article).where(*conditions)
        return self.session.scalar(stmt) or 0

    def get(self, article_id: UUID) -> Article | None:
        return self.session.get(Article, article_id)

    def set_read(self, article: Article, is_read: bool) -> Article:
        article.is_read = is_read
        self.session.flush()
        return article

    def set_favorite(self, article: Article, is_favorite: bool) -> Article:
        article.is_favorite = is_favorite
        self.session.flush()
        return article

    def mark_all_read(
        self,
        *,
        feed_id: UUID | None = None,
        folder_id: UUID | None = None,
        article_ids: list[UUID] | None = None,
    ) -> int:
        """Bulk update; returns how many rows actually changed."""
        stmt = update(Article).where(Article.is_read.is_(False)).values(is_read=True)

        if feed_id is not None:
            stmt = stmt.where(Article.feed_id == feed_id)
        if folder_id is not None:
            stmt = stmt.where(
                Article.feed_id.in_(select(Feed.id).where(Feed.folder_id == folder_id))
            )
        if article_ids:
            stmt = stmt.where(Article.id.in_(article_ids))

        result = cast("CursorResult[Any]", self.session.execute(stmt))
        return result.rowcount or 0

    @staticmethod
    def _conditions(
        *,
        feed_id: UUID | None,
        folder_id: UUID | None,
        is_read: bool | None,
        is_favorite: bool | None,
        q: str | None,
        published_since: datetime | None,
        published_until: datetime | None,
    ) -> list[ColumnElement[bool]]:
        conditions: list[ColumnElement[bool]] = []

        if feed_id is not None:
            conditions.append(Article.feed_id == feed_id)
        if folder_id is not None:
            conditions.append(
                Article.feed_id.in_(select(Feed.id).where(Feed.folder_id == folder_id))
            )
        if is_read is not None:
            conditions.append(Article.is_read.is_(is_read))
        if is_favorite is not None:
            conditions.append(Article.is_favorite.is_(is_favorite))
        if q:
            pattern = f"%{q}%"
            conditions.append(or_(Article.title.ilike(pattern), Article.description.ilike(pattern)))
        if published_since is not None:
            conditions.append(Article.published_at >= published_since)
        if published_until is not None:
            conditions.append(Article.published_at <= published_until)

        return conditions


def get_article_repository(db: Annotated[Session, Depends(get_db)]) -> ArticleRepository:
    """FastAPI dependency factory."""
    return ArticleRepository(db)


ArticleRepositoryDep = Annotated[ArticleRepository, Depends(get_article_repository)]
