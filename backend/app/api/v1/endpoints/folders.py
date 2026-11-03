from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, status

from app.schemas.folder import FolderCreate, FolderRead, FolderUpdate, FolderWithCounts
from app.services.folder_service import FolderServiceDep

router = APIRouter(prefix="/folders", tags=["folders"])


@router.get("", response_model=list[FolderWithCounts])
def list_folders(
    service: FolderServiceDep,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[FolderWithCounts]:
    return service.list_folders(limit=limit, offset=offset)


@router.post("", response_model=FolderRead, status_code=status.HTTP_201_CREATED)
def create_folder(payload: FolderCreate, service: FolderServiceDep) -> FolderRead:
    return service.create_folder(payload)


@router.get("/{folder_id}", response_model=FolderRead)
def get_folder(folder_id: UUID, service: FolderServiceDep) -> FolderRead:
    return service.get_folder(folder_id)


@router.patch("/{folder_id}", response_model=FolderRead)
def rename_folder(folder_id: UUID, payload: FolderUpdate, service: FolderServiceDep) -> FolderRead:
    return service.rename_folder(folder_id, payload)


@router.delete("/{folder_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_folder(folder_id: UUID, service: FolderServiceDep) -> None:
    service.delete_folder(folder_id)
