from fastapi import APIRouter

from app.schemas.stats import StatsRead
from app.services.stats_service import StatsServiceDep

router = APIRouter(prefix="/stats", tags=["stats"])


@router.get("", response_model=StatsRead)
def get_stats(service: StatsServiceDep) -> StatsRead:
    return service.get_stats()
