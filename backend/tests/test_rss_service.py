from datetime import UTC, datetime

import httpx
import pytest

from app.models.article import Article
from app.models.feed import Feed
from app.services import rss_service


def test_parse_feed_reads_channel_metadata(sample_feed_bytes: bytes) -> None:
    parsed = rss_service.parse_feed(sample_feed_bytes)

    assert parsed.title == "Sample Feed"
    assert parsed.site_url == "https://example.test"
    assert parsed.description == "Offline fixture for tests"


def test_parse_feed_uses_guid_and_falls_back_to_link(sample_feed_bytes: bytes) -> None:
    parsed = rss_service.parse_feed(sample_feed_bytes)

    assert [article.guid for article in parsed.articles] == [
        "guid-1",
        "https://example.test/2",
        "guid-1",
    ]


def test_parse_feed_discards_item_without_link_and_guid(sample_feed_bytes: bytes) -> None:
    parsed = rss_service.parse_feed(sample_feed_bytes)

    assert len(parsed.articles) == 3
    assert all(article.link for article in parsed.articles)


def test_parse_feed_extracts_author_and_content(sample_feed_bytes: bytes) -> None:
    parsed = rss_service.parse_feed(sample_feed_bytes)

    assert parsed.articles[0].author == "Rafael Sato"
    assert parsed.articles[0].content == "<p>Full body of the first article.</p>"
    assert parsed.articles[1].author is None
    assert parsed.articles[1].content is None


def test_parse_feed_converts_dates_to_utc(sample_feed_bytes: bytes) -> None:
    parsed = rss_service.parse_feed(sample_feed_bytes)

    assert parsed.articles[0].published_at == datetime(2026, 11, 3, 10, 0, tzinfo=UTC)


def test_parse_feed_defaults_missing_date_to_now(sample_feed_bytes: bytes) -> None:
    parsed = rss_service.parse_feed(sample_feed_bytes)
    duplicate = parsed.articles[2]

    assert duplicate.published_at.tzinfo is not None
    assert duplicate.published_at > datetime(2026, 1, 1, tzinfo=UTC)


def test_parse_feed_clips_values_to_column_limits() -> None:
    long_title = "x" * 600
    content = (
        '<?xml version="1.0"?><rss version="2.0"><channel><title>L</title>'
        "<link>https://l.test</link><item>"
        f"<title>{long_title}</title><link>https://l.test/1</link><guid>g</guid>"
        "</item></channel></rss>"
    ).encode()

    parsed = rss_service.parse_feed(content)

    assert len(parsed.articles[0].title) == rss_service.MAX_TITLE


@pytest.mark.parametrize("payload", [b"", b"<html>not a feed</html>", b'{"json": true}'])
def test_parse_feed_rejects_invalid_documents(payload: bytes) -> None:
    with pytest.raises(rss_service.InvalidFeedError):
        rss_service.parse_feed(payload)


def test_ingest_inserts_only_new_articles(
    session,
    sample_feed_bytes: bytes,
) -> None:
    feed = Feed(title="Sample", url="https://example.test/rss")
    session.add(feed)
    session.flush()

    parsed = rss_service.parse_feed(sample_feed_bytes)
    first = rss_service.ingest_articles(session, feed.id, parsed.articles)
    second = rss_service.ingest_articles(session, feed.id, parsed.articles)

    stored = session.query(Article).filter(Article.feed_id == feed.id).count()
    assert (first, second, stored) == (2, 0, 2)


def test_fetch_feed_bytes_raises_on_http_error(monkeypatch) -> None:
    transport = httpx.MockTransport(lambda request: httpx.Response(404))
    original_client = httpx.Client

    monkeypatch.setattr(
        httpx, "Client", lambda **kwargs: original_client(transport=transport, **kwargs)
    )

    with pytest.raises(rss_service.FeedFetchError):
        rss_service.fetch_feed_bytes("https://example.test/rss")


def test_fetch_feed_bytes_enforces_size_limit(monkeypatch) -> None:
    transport = httpx.MockTransport(lambda request: httpx.Response(200, content=b"x" * 200))
    original_client = httpx.Client

    monkeypatch.setattr(
        httpx, "Client", lambda **kwargs: original_client(transport=transport, **kwargs)
    )
    monkeypatch.setattr(rss_service, "MAX_FEED_BYTES", 100)

    with pytest.raises(rss_service.FeedFetchError, match="limit"):
        rss_service.fetch_feed_bytes("https://example.test/rss")
