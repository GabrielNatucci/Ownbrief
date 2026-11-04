from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from time import monotonic
from uuid import UUID

import feedparser
import httpx
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.article import Article

USER_AGENT = "rss-news-aggregator/0.1"
MAX_FEED_BYTES = 5 * 1024 * 1024
MAX_TITLE = 500
MAX_LINK = 2048
MAX_GUID = 512
MAX_AUTHOR = 200


class FeedFetchError(Exception):
    """The feed URL could not be fetched."""


class InvalidFeedError(Exception):
    """The response is not a valid RSS/Atom document."""


@dataclass(frozen=True)
class ParsedArticle:
    guid: str
    title: str
    link: str
    description: str | None
    author: str | None
    content: str | None
    published_at: datetime


@dataclass(frozen=True)
class ParsedFeed:
    title: str
    site_url: str | None
    description: str | None
    articles: list[ParsedArticle]


def fetch_feed_bytes(url: str) -> bytes:
    """Download the feed document, capped by size and total time."""
    deadline = monotonic() + settings.feed_fetch_timeout

    try:
        with httpx.Client(
            timeout=settings.feed_fetch_timeout,
            follow_redirects=True,
            headers={"User-Agent": USER_AGENT},
        ) as client:
            with client.stream("GET", url) as response:
                response.raise_for_status()

                chunks: list[bytes] = []
                received = 0
                for chunk in response.iter_bytes():
                    received += len(chunk)
                    if received > MAX_FEED_BYTES:
                        raise FeedFetchError(f"feed exceeds the {MAX_FEED_BYTES} bytes limit")
                    if monotonic() > deadline:
                        raise FeedFetchError("feed fetch exceeded the total time limit")
                    chunks.append(chunk)
    except httpx.HTTPError as exc:
        raise FeedFetchError(f"could not fetch feed: {exc}") from exc

    return b"".join(chunks)


def parse_feed(content: bytes) -> ParsedFeed:
    """Parse RSS/Atom bytes into feed metadata and normalized articles."""
    parsed = feedparser.parse(content)

    if parsed.bozo and not parsed.entries:
        raise InvalidFeedError("response is not a valid RSS or Atom document")
    if not parsed.entries and not parsed.feed.get("title"):
        raise InvalidFeedError("document has no feed metadata and no entries")

    channel = parsed.feed
    articles: list[ParsedArticle] = []
    for entry in parsed.entries:
        link = _clean(entry.get("link"))
        if not link:
            continue

        guid = _clean(entry.get("id")) or _clean(entry.get("guid")) or link
        title = _clean(entry.get("title")) or link

        articles.append(
            ParsedArticle(
                guid=_clip(guid, MAX_GUID),
                title=_clip(title, MAX_TITLE),
                link=_clip(link, MAX_LINK),
                description=_clean(entry.get("summary")) or _clean(entry.get("description")),
                author=_author(entry),
                content=_content(entry),
                published_at=_published_at(entry),
            )
        )

    return ParsedFeed(
        title=_clip(_clean(channel.get("title")) or "Untitled feed", MAX_TITLE),
        site_url=_clip(_clean(channel.get("link")), MAX_LINK) or None,
        description=_clean(channel.get("subtitle")) or _clean(channel.get("description")),
        articles=articles,
    )


def fetch_and_parse(url: str) -> ParsedFeed:
    return parse_feed(fetch_feed_bytes(url))


def ingest_articles(session: Session, feed_id: UUID, articles: Sequence[ParsedArticle]) -> int:
    """Insert unseen articles for a feed; return how many were new.

    Existing GUIDs are checked in a single query. Each insert also runs inside a
    savepoint so a concurrent duplicate is skipped instead of failing the batch.
    """
    if not articles:
        return 0

    guids = [article.guid for article in articles]
    known = set(
        session.scalars(
            select(Article.guid).where(Article.feed_id == feed_id, Article.guid.in_(guids))
        )
    )

    inserted = 0
    for article in articles:
        if article.guid in known:
            continue
        try:
            with session.begin_nested():
                session.add(
                    Article(
                        feed_id=feed_id,
                        guid=article.guid,
                        title=article.title,
                        link=article.link,
                        description=article.description,
                        author=article.author,
                        content=article.content,
                        published_at=article.published_at,
                    )
                )
        except IntegrityError:
            continue

        known.add(article.guid)
        inserted += 1

    return inserted


def _clean(value: str | None) -> str:
    return (value or "").strip()


def _clip(value: str, limit: int) -> str:
    return value[:limit]


def _published_at(entry: dict) -> datetime:
    """Convert feedparser's UTC struct_time to datetime; fall back to now."""
    for key in ("published_parsed", "updated_parsed"):
        parsed_time = entry.get(key)
        if parsed_time:
            return datetime(*parsed_time[:6], tzinfo=UTC)
    return datetime.now(UTC)


def _author(entry: dict) -> str | None:
    """Extract the author, unwrapping the `email (Name)` form used by RSS 2.0."""
    raw = _clean(entry.get("author"))
    if not raw:
        authors = entry.get("authors") or []
        if authors and isinstance(authors[0], dict):
            raw = _clean(authors[0].get("name"))
    if not raw:
        return None
    if raw.endswith(")") and "(" in raw:
        raw = raw[raw.rindex("(") + 1 : -1]
    return _clip(raw.strip(), MAX_AUTHOR) or None


def _content(entry: dict) -> str | None:
    """Full content from Atom `content` or RSS `content:encoded`; summary is separate."""
    for item in entry.get("content") or []:
        value = _clean(item.get("value"))
        if value:
            return value
    return None
