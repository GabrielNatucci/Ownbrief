from typing import Annotated
from uuid import UUID

from fastapi import Depends
from sqlalchemy import case, distinct, func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.article import Article
from app.models.feed import Feed
from app.models.folder import Folder


class FolderRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def list_with_counts(self, limit: int = 50, offset: int = 0) -> list[tuple[Folder, int, int]]:
        """Return (folder, feeds_count, unread_count) ordered by name."""
        unread_count = func.coalesce(func.sum(case((Article.is_read.is_(False), 1), else_=0)), 0)
        stmt = (
            select(Folder, func.count(distinct(Feed.id)), unread_count)
            .outerjoin(Feed, Feed.folder_id == Folder.id)
            .outerjoin(Article, Article.feed_id == Feed.id)
            .group_by(Folder.id)
            .order_by(Folder.name)
            .limit(limit)
            .offset(offset)
        )

        rows = self.session.execute(stmt).all()
        return [(folder, int(feeds), int(unread)) for folder, feeds, unread in rows]

    def get(self, folder_id: UUID) -> Folder | None:
        return self.session.get(Folder, folder_id)

    def get_by_name(self, name: str) -> Folder | None:
        return self.session.scalar(select(Folder).where(Folder.name == name))

    def create(self, name: str) -> Folder:
        folder = Folder(name=name)
        self.session.add(folder)
        self.session.flush()
        return folder

    def rename(self, folder: Folder, name: str) -> Folder:
        folder.name = name
        self.session.flush()
        return folder

    def delete(self, folder: Folder) -> None:
        self.session.delete(folder)
        self.session.flush()


def get_folder_repository(
    db: Annotated[Session, Depends(get_db)],
) -> FolderRepository:
    """FastAPI dependency factory."""
    return FolderRepository(db)


FolderRepositoryDep = Annotated[FolderRepository, Depends(get_folder_repository)]
