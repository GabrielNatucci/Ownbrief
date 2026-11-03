from fastapi import APIRouter

from app.api.v1.endpoints import articles, feeds, folders, stats

api_router = APIRouter()
api_router.include_router(folders.router)
api_router.include_router(feeds.router)
api_router.include_router(articles.router)
api_router.include_router(stats.router)
