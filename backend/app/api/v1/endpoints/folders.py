from uuid import UUID

from fastapi import APIRouter, status

from app.schemas.folder import FolderCreate, FolderRead, FolderUpdate, FolderWithCounts
from app.services.folder_service import FolderServiceDep

router = APIRouter(prefix="/folders", tags=["folders"])


@router.get("", response_model=list[FolderWithCounts])
def list_folders(service: FolderServiceDep) -> list[FolderWithCounts]:
    return service.list_folders()


@router.post("", response_model=FolderRead, status_code=status.HTTP_201_CREATED)
def create_folder(payload: FolderCreate, service: FolderServiceDep) -> FolderRead:
    return service.create_folder(payload)


@router.patch("/{folder_id}", response_model=FolderRead)
def rename_folder(folder_id: UUID, payload: FolderUpdate, service: FolderServiceDep) -> FolderRead:
    return service.rename_folder(folder_id, payload)


@router.delete("/{folder_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_folder(folder_id: UUID, service: FolderServiceDep) -> None:
    service.delete_folder(folder_id)
