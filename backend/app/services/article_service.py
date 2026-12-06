from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.article import Article
from app.repositories.article_repository import ArticleRepository
from app.schemas.article import (
    ArticleListRead,
    ArticleRead,
    MarkAllReadRequest,
    MarkAllReadResponse,
    MarkFavoriteRequest,
    MarkReadRequest,
)


class ArticleService:
    def __init__(self, repository: ArticleRepository, session: Session) -> None:
        self.repository = repository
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
    ) -> ArticleListRead:
        filters = {
            "feed_id": feed_id,
            "folder_id": folder_id,
            "is_read": is_read,
            "is_favorite": is_favorite,
            "q": q,
            "published_since": published_since,
            "published_until": published_until,
        }
        articles = self.repository.list_articles(**filters, limit=limit, offset=offset)
        total = self.repository.count_articles(**filters)

        items = [ArticleRead.model_validate(article) for article in articles]
        return ArticleListRead(
            items=items,
            total=total,
            limit=limit,
            offset=offset,
            has_more=offset + len(items) < total,
        )

    def get_article(self, article_id: UUID) -> ArticleRead:
        return ArticleRead.model_validate(self._get_or_404(article_id))

    def set_read(self, article_id: UUID, payload: MarkReadRequest) -> ArticleRead:
        article = self._get_or_404(article_id)
        article = self.repository.set_read(article, payload.is_read)
        self.session.commit()
        return ArticleRead.model_validate(article)

    def set_favorite(self, article_id: UUID, payload: MarkFavoriteRequest) -> ArticleRead:
        article = self._get_or_404(article_id)
        article = self.repository.set_favorite(article, payload.is_favorite)
        self.session.commit()
        return ArticleRead.model_validate(article)

    def mark_all_read(self, payload: MarkAllReadRequest) -> MarkAllReadResponse:
        revisions = self.repository.mark_all_read(
            feed_id=payload.feed_id,
            folder_id=payload.folder_id,
            article_ids=payload.article_ids,
        )
        self.session.commit()
        return MarkAllReadResponse(
            updated=len(revisions),
            updated_article_ids=list(revisions),
            updated_article_revisions=revisions,
        )

    def _get_or_404(self, article_id: UUID) -> Article:
        article = self.repository.get(article_id)
        if article is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Article not found")
        return article


def get_article_service(db: Annotated[Session, Depends(get_db)]) -> ArticleService:
    """FastAPI dependency factory."""
    return ArticleService(ArticleRepository(db), db)


ArticleServiceDep = Annotated[ArticleService, Depends(get_article_service)]
