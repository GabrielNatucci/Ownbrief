from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, status

from app.schemas.feed import (
    FeedCreate,
    FeedRead,
    FeedSyncAllRead,
    FeedSyncRead,
    FeedUpdate,
    FeedWithCounts,
)
from app.services.feed_service import FeedServiceDep

router = APIRouter(prefix="/feeds", tags=["feeds"])


@router.get("", response_model=list[FeedWithCounts])
def list_feeds(
    service: FeedServiceDep,
    folder_id: Annotated[UUID | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[FeedWithCounts]:
    return service.list_feeds(folder_id, limit=limit, offset=offset)


@router.post("", response_model=FeedRead, status_code=status.HTTP_201_CREATED)
def create_feed(payload: FeedCreate, service: FeedServiceDep) -> FeedRead:
    return service.create_feed(payload)


@router.post("/sync", response_model=FeedSyncAllRead)
def sync_all_feeds(service: FeedServiceDep) -> FeedSyncAllRead:
    return service.sync_all()


@router.get("/{feed_id}", response_model=FeedRead)
def get_feed(feed_id: UUID, service: FeedServiceDep) -> FeedRead:
    return service.get_feed(feed_id)


@router.patch("/{feed_id}", response_model=FeedRead)
def update_feed(feed_id: UUID, payload: FeedUpdate, service: FeedServiceDep) -> FeedRead:
    return service.update_feed(feed_id, payload)


@router.delete("/{feed_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_feed(feed_id: UUID, service: FeedServiceDep) -> None:
    service.delete_feed(feed_id)


@router.post("/{feed_id}/sync", response_model=FeedSyncRead)
def sync_feed(feed_id: UUID, service: FeedServiceDep) -> FeedSyncRead:
    return service.sync_feed(feed_id)
