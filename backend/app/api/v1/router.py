"""v1 router aggregation point."""

from fastapi import APIRouter

from app.api.v1.endpoints import folders

api_router = APIRouter()
api_router.include_router(folders.router)
