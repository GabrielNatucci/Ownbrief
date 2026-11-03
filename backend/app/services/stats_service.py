from typing import Annotated

from fastapi import Depends

from app.repositories.stats_repository import StatsRepository, get_stats_repository
from app.schemas.stats import StatsRead


class StatsService:
    def __init__(self, repository: StatsRepository) -> None:
        self.repository = repository

    def get_stats(self) -> StatsRead:
        return self.repository.get_stats()


def get_stats_service(
    repository: Annotated[StatsRepository, Depends(get_stats_repository)],
) -> StatsService:
    """FastAPI dependency factory."""
    return StatsService(repository)


StatsServiceDep = Annotated[StatsService, Depends(get_stats_service)]
