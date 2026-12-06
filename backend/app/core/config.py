from datetime import time
from typing import Annotated
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import StringConstraints, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=("../.env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str
    cors_origins: str

    project_name: str = "Ownbrief"
    version: str = "0.1.0"
    api_v1_prefix: str = "/api/v1"
    feed_fetch_timeout: float = 10.0
    log_level: str = "INFO"
    feed_sync_enabled: bool = True
    feed_sync_time: Annotated[
        str, StringConstraints(pattern=r"^(?:[01][0-9]|2[0-3]):[0-5][0-9]$")
    ] = "06:00"
    feed_sync_timezone: str = "America/Sao_Paulo"

    @field_validator("feed_sync_timezone")
    @classmethod
    def validate_feed_sync_timezone(cls, value: str) -> str:
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError) as exc:
            raise ValueError("expected an available IANA timezone") from exc
        return value

    @property
    def feed_sync_local_time(self) -> time:
        return time.fromisoformat(self.feed_sync_time)

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


settings = Settings()  # type: ignore[call-arg]
