from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, StrictBool, field_validator, model_validator

from app.core.config import FEED_SYNC_TIME_PATTERN

LocalTime = Annotated[str, Field(pattern=FEED_SYNC_TIME_PATTERN)]
Weekday = Annotated[int, Field(strict=True, ge=0, le=6)]


class FeedScheduleWrite(BaseModel):
    model_config = ConfigDict(extra="forbid")

    enabled: StrictBool
    frequency: Literal["daily", "weekly"]
    times: list[LocalTime] = Field(min_length=1, max_length=1440)
    weekdays: list[Weekday] = Field(max_length=7, description="Monday (0) through Sunday (6).")

    @field_validator("times")
    @classmethod
    def sort_times(cls, value: list[str]) -> list[str]:
        return sorted(set(value))

    @field_validator("weekdays")
    @classmethod
    def sort_days(cls, value: list[int]) -> list[int]:
        return sorted(set(value))

    @model_validator(mode="after")
    def check_frequency(self) -> Self:
        if self.frequency == "weekly" and not self.weekdays:
            raise ValueError("weekly schedules require at least one weekday")
        if self.frequency == "daily" and self.weekdays:
            raise ValueError("daily schedules require an empty weekdays list")
        return self


class FeedScheduleRead(FeedScheduleWrite):
    timezone: str
