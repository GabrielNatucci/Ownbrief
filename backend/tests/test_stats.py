from datetime import UTC, datetime

from app.models.article import Article
from app.models.feed import Feed
from app.models.folder import Folder

BASE = "/api/v1/stats"


def test_stats_are_zero_on_an_empty_database(client) -> None:
    payload = client.get(BASE).json()

    assert payload == {
        "folders": 0,
        "feeds": 0,
        "feeds_with_error": 0,
        "articles": 0,
        "unread": 0,
        "favorites": 0,
        "last_synced_at": None,
    }


def test_stats_aggregate_every_table(client, session) -> None:
    folder = Folder(name="Tech")
    session.add(folder)
    session.flush()

    synced_at = datetime(2026, 11, 3, 10, 0, tzinfo=UTC)
    feed = Feed(
        title="Feed A",
        url="https://a.test/rss",
        folder_id=folder.id,
        last_synced_at=synced_at,
    )
    broken = Feed(title="Feed B", url="https://b.test/rss", last_error="timeout")
    session.add_all([feed, broken])
    session.flush()

    session.add_all(
        [
            Article(
                feed_id=feed.id,
                title="Unread",
                link="https://a.test/1",
                guid="g1",
                published_at=synced_at,
            ),
            Article(
                feed_id=feed.id,
                title="Read and favorite",
                link="https://a.test/2",
                guid="g2",
                published_at=synced_at,
                is_read=True,
                is_favorite=True,
            ),
        ]
    )
    session.flush()

    payload = client.get(BASE).json()

    last_synced = datetime.fromisoformat(payload.pop("last_synced_at"))

    assert payload == {
        "folders": 1,
        "feeds": 2,
        "feeds_with_error": 1,
        "articles": 2,
        "unread": 1,
        "favorites": 1,
    }
    # SQLite drops the timezone, so compare the wall clock value.
    assert last_synced.replace(tzinfo=None) == synced_at.replace(tzinfo=None)
