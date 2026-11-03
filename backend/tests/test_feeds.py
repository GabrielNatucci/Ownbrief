import pytest
from sqlalchemy import func, select

from app.models.article import Article
from app.models.feed import Feed
from app.models.folder import Folder
from app.services import rss_service

BASE = "/api/v1/feeds"
URL = "https://example.test/rss"


@pytest.fixture
def offline_fetch(monkeypatch, sample_feed_bytes: bytes):
    """Replace the only network seam with the local XML fixture."""
    monkeypatch.setattr(rss_service, "fetch_feed_bytes", lambda url: sample_feed_bytes)


def test_create_feed_ingests_articles(client, session, offline_fetch) -> None:
    response = client.post(BASE, json={"url": URL})

    assert response.status_code == 201
    body = response.json()
    assert body["title"] == "Sample Feed"
    assert body["site_url"] == "https://example.test"
    assert body["last_synced_at"] is not None

    stored = session.scalar(select(func.count()).select_from(Article))
    assert stored == 2


def test_create_feed_rejects_duplicate_url(client, offline_fetch) -> None:
    client.post(BASE, json={"url": URL})

    response = client.post(BASE, json={"url": URL})

    assert response.status_code == 409


def test_create_feed_rejects_invalid_url_scheme(client) -> None:
    assert client.post(BASE, json={"url": "ftp://example.test/rss"}).status_code == 422


def test_create_feed_returns_400_and_persists_nothing(client, session, monkeypatch) -> None:
    def explode(url: str) -> bytes:
        raise rss_service.FeedFetchError("could not fetch feed")

    monkeypatch.setattr(rss_service, "fetch_feed_bytes", explode)

    response = client.post(BASE, json={"url": "https://broken.test/rss"})

    assert response.status_code == 400
    assert session.scalar(select(func.count()).select_from(Feed)) == 0
    assert client.get(BASE).json() == []


def test_create_feed_with_unknown_folder_returns_404(client, offline_fetch) -> None:
    response = client.post(
        BASE,
        json={"url": URL, "folder_id": "00000000-0000-0000-0000-000000000000"},
    )

    assert response.status_code == 404


def test_list_feeds_returns_unread_count(client, offline_fetch) -> None:
    client.post(BASE, json={"url": URL})

    payload = client.get(BASE).json()

    assert payload[0]["unread_count"] == 2


def test_list_feeds_filters_by_folder(client, session, offline_fetch) -> None:
    folder = Folder(name="Tech")
    session.add(folder)
    session.flush()

    client.post(BASE, json={"url": URL, "folder_id": str(folder.id)})

    assert len(client.get(BASE, params={"folder_id": str(folder.id)}).json()) == 1
    assert len(client.get(BASE, params={"limit": 1}).json()) == 1


def test_patch_moves_feed_and_clears_folder(client, offline_fetch) -> None:
    folder_id = client.post("/api/v1/folders", json={"name": "Tech"}).json()["id"]
    feed_id = client.post(BASE, json={"url": URL}).json()["id"]

    moved = client.patch(f"{BASE}/{feed_id}", json={"folder_id": folder_id})
    cleared = client.patch(f"{BASE}/{feed_id}", json={"folder_id": None})

    assert moved.json()["folder_id"] == folder_id
    assert cleared.json()["folder_id"] is None


def test_patch_rejects_null_title(client, offline_fetch) -> None:
    feed_id = client.post(BASE, json={"url": URL}).json()["id"]

    response = client.patch(f"{BASE}/{feed_id}", json={"title": None})

    assert response.status_code == 422


def test_sync_is_idempotent(client, offline_fetch) -> None:
    feed_id = client.post(BASE, json={"url": URL}).json()["id"]

    first = client.post(f"{BASE}/{feed_id}/sync").json()
    second = client.post(f"{BASE}/{feed_id}/sync").json()

    assert first["new_articles"] == 0
    assert second["new_articles"] == 0
    assert first["failed"] == 0


def test_sync_failure_is_persisted_as_feed_state(client, offline_fetch, monkeypatch) -> None:
    feed_id = client.post(BASE, json={"url": URL}).json()["id"]

    def explode(url: str) -> bytes:
        raise rss_service.FeedFetchError("connection refused")

    monkeypatch.setattr(rss_service, "fetch_feed_bytes", explode)

    response = client.post(f"{BASE}/{feed_id}/sync")

    assert response.status_code == 200
    assert response.json() == {
        "synced": 0,
        "failed": 1,
        "new_articles": 0,
        "error": "connection refused",
    }
    assert client.get(f"{BASE}/{feed_id}").json()["last_error"] == "connection refused"


def test_sync_all_isolates_failures(client, offline_fetch, monkeypatch, session) -> None:
    client.post(BASE, json={"url": URL})

    original = rss_service.fetch_feed_bytes
    broken = "https://broken.test/rss"

    def flaky(url: str) -> bytes:
        if url == broken:
            raise rss_service.FeedFetchError("timeout")
        return original(url)

    session.add(Feed(title="Broken", url=broken))
    session.flush()
    monkeypatch.setattr(rss_service, "fetch_feed_bytes", flaky)

    payload = client.post(f"{BASE}/sync").json()

    assert payload == {"synced": 1, "failed": 1, "new_articles": 0}


def test_delete_feed_removes_its_articles(client, session, offline_fetch) -> None:
    feed_id = client.post(BASE, json={"url": URL}).json()["id"]

    assert client.delete(f"{BASE}/{feed_id}").status_code == 204

    assert session.scalar(select(func.count()).select_from(Article)) == 0
