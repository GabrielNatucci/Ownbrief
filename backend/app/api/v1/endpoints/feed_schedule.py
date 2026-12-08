from fastapi import APIRouter

from app.schemas.feed_schedule import FeedScheduleRead, FeedScheduleWrite
from app.services.feed_schedule_service import FeedScheduleServiceDep

router = APIRouter(prefix="/feed-schedule", tags=["feed-schedule"])


@router.get("", response_model=FeedScheduleRead)
def get_feed_schedule(service: FeedScheduleServiceDep) -> FeedScheduleRead:
    return service.get()


@router.put("", response_model=FeedScheduleRead)
def update_feed_schedule(
    payload: FeedScheduleWrite, service: FeedScheduleServiceDep
) -> FeedScheduleRead:
    return service.save(payload)
