import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.feed_schedule import FeedSchedule

PATH = "/api/v1/feed-schedule"
WEEKLY = {
    "enabled": True,
    "frequency": "weekly",
    "times": ["18:45", "07:15", "07:15"],
    "weekdays": [4, 0, 4],
}


def test_schedule_uses_legacy_env_until_saved(client, engine, monkeypatch) -> None:
    monkeypatch.setattr(settings, "feed_sync_time", "06:00")
    monkeypatch.setattr(settings, "feed_sync_timezone", "Asia/Tokyo")
    expected = {
        "enabled": False,
        "frequency": "daily",
        "times": ["06:00"],
        "weekdays": [],
        "timezone": "Asia/Tokyo",
    }
    assert client.get(PATH).json() == expected
    monkeypatch.setattr(settings, "feed_sync_enabled", True)
    assert client.get(PATH).json() == {**expected, "enabled": True}

    result = client.put(PATH, json=WEEKLY)
    expected = {**WEEKLY, "times": ["07:15", "18:45"], "weekdays": [0, 4], "timezone": "Asia/Tokyo"}
    assert result.status_code == 200
    assert result.json() == expected

    monkeypatch.setattr(settings, "feed_sync_enabled", False)
    monkeypatch.setattr(settings, "feed_sync_time", "06:00,18:00")
    assert client.get(PATH).json() == expected
    disabled = {**WEEKLY, "enabled": False}
    for _ in range(2):
        assert client.put(PATH, json=disabled).json() == {**expected, "enabled": False}
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(FeedSchedule)) == 1
        assert db.get(FeedSchedule, 1).enabled is False


@pytest.mark.parametrize(
    "changes",
    [
        {"times": []},
        {"times": ["24:00"]},
        {"times": ["6:00"]},
        {"times": ["06:00\n"]},
        {"times": ["06:60"]},
        {"frequency": "monthly"},
        {"frequency": "daily"},
        {"weekdays": []},
        {"weekdays": [7]},
        {"weekdays": [True]},
        {"weekdays": ["1"]},
        {"enabled": "false"},
        {"timezone": "UTC"},
    ],
)
def test_invalid_schedule_keeps_previous_settings(client, changes) -> None:
    before = client.put(PATH, json=WEEKLY).json()
    invalid = client.put(PATH, json={**WEEKLY, **changes})
    assert invalid.status_code == 422
    assert invalid.json()["errors"]
    assert client.get(PATH).json() == before
