from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.folder import Folder
from app.repositories.folder_repository import FolderRepository
from app.schemas.folder import FolderCreate, FolderRead, FolderUpdate, FolderWithCounts


class FolderService:
    def __init__(self, repository: FolderRepository, session: Session) -> None:
        self.repository = repository
        self.session = session

    def list_folders(self, limit: int = 50, offset: int = 0) -> list[FolderWithCounts]:
        return [
            FolderWithCounts(
                id=folder.id,
                name=folder.name,
                created_at=folder.created_at,
                feeds_count=feeds_count,
                unread_count=unread_count,
            )
            for folder, feeds_count, unread_count in self.repository.list_with_counts(
                limit=limit, offset=offset
            )
        ]

    def get_folder(self, folder_id: UUID) -> FolderRead:
        return FolderRead.model_validate(self._get_or_404(folder_id))

    def create_folder(self, data: FolderCreate) -> FolderRead:
        if self.repository.get_by_name(data.name) is not None:
            raise self._conflict(data.name)

        try:
            folder = self.repository.create(data.name)
            self.session.commit()
        except IntegrityError as exc:
            self.session.rollback()
            raise self._conflict(data.name) from exc

        return FolderRead.model_validate(folder)

    def rename_folder(self, folder_id: UUID, data: FolderUpdate) -> FolderRead:
        folder = self._get_or_404(folder_id)

        existing = self.repository.get_by_name(data.name)
        if existing is not None and existing.id != folder.id:
            raise self._conflict(data.name)

        try:
            folder = self.repository.rename(folder, data.name)
            self.session.commit()
        except IntegrityError as exc:
            self.session.rollback()
            raise self._conflict(data.name) from exc

        return FolderRead.model_validate(folder)

    def delete_folder(self, folder_id: UUID) -> None:
        folder = self._get_or_404(folder_id)
        self.repository.delete(folder)
        self.session.commit()

    def _get_or_404(self, folder_id: UUID) -> Folder:
        folder = self.repository.get(folder_id)
        if folder is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Folder not found")
        return folder

    @staticmethod
    def _conflict(name: str) -> HTTPException:
        return HTTPException(
            status.HTTP_409_CONFLICT,
            f"A folder named '{name}' already exists",
        )


def get_folder_service(db: Annotated[Session, Depends(get_db)]) -> FolderService:
    return FolderService(FolderRepository(db), db)


FolderServiceDep = Annotated[FolderService, Depends(get_folder_service)]
