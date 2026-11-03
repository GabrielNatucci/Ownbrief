from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, StringConstraints

FolderName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class FolderCreate(BaseModel):
    name: FolderName


class FolderUpdate(BaseModel):
    name: FolderName


class FolderRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    created_at: datetime


class FolderWithCounts(FolderRead):
    feeds_count: int = 0
    unread_count: int = 0
