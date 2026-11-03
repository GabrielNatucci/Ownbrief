from fastapi import APIRouter

from app.api.v1.endpoints import feeds, folders

api_router = APIRouter()
api_router.include_router(folders.router)
api_router.include_router(feeds.router)
