from typing import Annotated

from fastapi import Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.article import Article
from app.models.feed import Feed
from app.models.folder import Folder
from app.schemas.stats import StatsRead


class StatsRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def get_stats(self) -> StatsRead:
        """All counters in a single round trip."""
        stmt = select(
            select(func.count()).select_from(Folder).scalar_subquery().label("folders"),
            select(func.count()).select_from(Feed).scalar_subquery().label("feeds"),
            select(func.count())
            .select_from(Feed)
            .where(Feed.last_error.is_not(None))
            .scalar_subquery()
            .label("feeds_with_error"),
            select(func.count()).select_from(Article).scalar_subquery().label("articles"),
            select(func.count())
            .select_from(Article)
            .where(Article.is_read.is_(False))
            .scalar_subquery()
            .label("unread"),
            select(func.count())
            .select_from(Article)
            .where(Article.is_favorite.is_(True))
            .scalar_subquery()
            .label("favorites"),
            select(func.max(Feed.last_synced_at)).scalar_subquery().label("last_synced_at"),
        )

        row = self.session.execute(stmt).one()
        return StatsRead(**dict(row._mapping))


def get_stats_repository(db: Annotated[Session, Depends(get_db)]) -> StatsRepository:
    """FastAPI dependency factory."""
    return StatsRepository(db)


StatsRepositoryDep = Annotated[StatsRepository, Depends(get_stats_repository)]
