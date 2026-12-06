import re
from datetime import time
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import field_validator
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
    feed_sync_time: str = "06:00,18:00"
    feed_sync_timezone: str = "America/Sao_Paulo"

    @field_validator("feed_sync_time")
    @classmethod
    def validate_feed_sync_time(cls, value: str) -> str:
        times = [item.strip() for item in value.split(",")]
        if any(not re.fullmatch(r"(?:[01][0-9]|2[0-3]):[0-5][0-9]", item) for item in times):
            raise ValueError("expected one or more HH:MM times separated by commas")
        return ",".join(sorted(set(times)))

    @field_validator("feed_sync_timezone")
    @classmethod
    def validate_feed_sync_timezone(cls, value: str) -> str:
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError) as exc:
            raise ValueError("expected an available IANA timezone") from exc
        return value

    @property
    def feed_sync_local_times(self) -> tuple[time, ...]:
        return tuple(time.fromisoformat(item) for item in self.feed_sync_time.split(","))

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


settings = Settings()  # type: ignore[call-arg]
