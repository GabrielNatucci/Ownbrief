from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query

from app.schemas.article import (
    ArticleListRead,
    ArticleRead,
    MarkAllReadRequest,
    MarkAllReadResponse,
    MarkFavoriteRequest,
    MarkReadRequest,
)
from app.services.article_service import ArticleServiceDep

router = APIRouter(prefix="/articles", tags=["articles"])


@router.get("", response_model=ArticleListRead)
def list_articles(
    service: ArticleServiceDep,
    feed_id: Annotated[UUID | None, Query()] = None,
    folder_id: Annotated[UUID | None, Query()] = None,
    is_read: Annotated[bool | None, Query()] = None,
    is_favorite: Annotated[bool | None, Query()] = None,
    q: Annotated[str | None, Query(max_length=200)] = None,
    published_since: Annotated[datetime | None, Query()] = None,
    published_until: Annotated[datetime | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> ArticleListRead:
    return service.list_articles(
        feed_id=feed_id,
        folder_id=folder_id,
        is_read=is_read,
        is_favorite=is_favorite,
        q=q,
        published_since=published_since,
        published_until=published_until,
        limit=limit,
        offset=offset,
    )


@router.post("/read-all", response_model=MarkAllReadResponse)
def mark_all_read(
    payload: MarkAllReadRequest,
    service: ArticleServiceDep,
) -> MarkAllReadResponse:
    return service.mark_all_read(payload)


@router.get("/{article_id}", response_model=ArticleRead)
def get_article(article_id: UUID, service: ArticleServiceDep) -> ArticleRead:
    return service.get_article(article_id)


@router.patch("/{article_id}/read", response_model=ArticleRead)
def mark_read(
    article_id: UUID,
    payload: MarkReadRequest,
    service: ArticleServiceDep,
) -> ArticleRead:
    return service.set_read(article_id, payload)


@router.patch("/{article_id}/favorite", response_model=ArticleRead)
def mark_favorite(
    article_id: UUID,
    payload: MarkFavoriteRequest,
    service: ArticleServiceDep,
) -> ArticleRead:
    return service.set_favorite(article_id, payload)
