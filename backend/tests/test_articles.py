from datetime import UTC, datetime, timedelta

import pytest

from app.models.article import Article
from app.models.feed import Feed
from app.models.folder import Folder

BASE = "/api/v1/articles"
MISSING = "00000000-0000-0000-0000-000000000000"


@pytest.fixture
def seeded(session) -> dict[str, object]:
    folder = Folder(name="Tech")
    session.add(folder)
    session.flush()

    feed = Feed(title="Feed A", url="https://a.test/rss", folder_id=folder.id)
    other = Feed(title="Feed B", url="https://b.test/rss")
    session.add_all([feed, other])
    session.flush()

    now = datetime.now(UTC)
    articles = [
        Article(
            feed_id=feed.id,
            title="Python release",
            link="https://a.test/1",
            guid="g1",
            published_at=now,
            is_read=False,
        ),
        Article(
            feed_id=feed.id,
            title="Design notes",
            link="https://a.test/2",
            guid="g2",
            published_at=now - timedelta(hours=1),
            is_read=True,
            is_favorite=True,
        ),
        Article(
            feed_id=other.id,
            title="Unrelated post",
            link="https://b.test/1",
            guid="g3",
            description="mentions python too",
            published_at=now - timedelta(hours=2),
            is_read=False,
        ),
    ]
    session.add_all(articles)
    session.flush()

    return {
        "folder_id": str(folder.id),
        "feed_id": str(feed.id),
        "other_id": str(other.id),
        "ids": [str(article.id) for article in articles],
    }


def list_payload(client, **params) -> dict:
    response = client.get(BASE, params=params)
    assert response.status_code == 200
    return response.json()


def list_titles(client, **params) -> list[str]:
    return [item["title"] for item in list_payload(client, **params)["items"]]


def test_list_orders_by_publication_desc(client, seeded) -> None:
    assert list_titles(client) == ["Python release", "Design notes", "Unrelated post"]


def test_list_returns_total_and_has_more(client, seeded) -> None:
    payload = list_payload(client, limit=2)

    assert payload["total"] == 3
    assert payload["limit"] == 2
    assert payload["offset"] == 0
    assert payload["has_more"] is True

    last_page = list_payload(client, limit=2, offset=2)
    assert last_page["has_more"] is False
    assert len(last_page["items"]) == 1


def test_total_respects_the_filters(client, seeded) -> None:
    payload = list_payload(client, is_read="false")

    assert payload["total"] == 2
    assert len(payload["items"]) == 2


def test_list_filters_by_read_and_favorite(client, seeded) -> None:
    assert list_payload(client, is_read="false")["total"] == 2
    assert list_payload(client, is_read="true")["total"] == 1
    assert list_payload(client, is_favorite="true")["total"] == 1


def test_list_filters_by_feed_and_folder(client, seeded) -> None:
    assert list_payload(client, feed_id=seeded["feed_id"])["total"] == 2
    assert list_payload(client, folder_id=seeded["folder_id"])["total"] == 2
    assert list_payload(client, folder_id=MISSING)["total"] == 0


def test_list_searches_title_and_description(client, seeded) -> None:
    titles = list_titles(client, q="python")

    assert set(titles) == {"Python release", "Unrelated post"}


def test_list_filters_by_publication_window(client, seeded) -> None:
    since = (datetime.now(UTC) - timedelta(minutes=90)).isoformat()
    until = since

    newer = list_payload(client, published_since=since)
    older = list_payload(client, published_until=until)

    assert newer["total"] == 2
    assert older["total"] == 1


def test_list_paginates(client, seeded) -> None:
    assert len(list_payload(client, limit=2)["items"]) == 2
    assert len(list_payload(client, limit=2, offset=2)["items"]) == 1
    assert client.get(BASE, params={"limit": 0}).status_code == 422
    assert client.get(BASE, params={"limit": 500}).status_code == 422


def test_get_article(client, seeded) -> None:
    article_id = seeded["ids"][0]

    assert client.get(f"{BASE}/{article_id}").status_code == 200
    assert client.get(f"{BASE}/{MISSING}").status_code == 404


def test_patch_read_is_idempotent(client, seeded) -> None:
    article_id = seeded["ids"][0]

    marked = client.patch(f"{BASE}/{article_id}/read", json={"is_read": True})
    again = client.patch(f"{BASE}/{article_id}/read", json={"is_read": True})

    assert marked.json()["is_read"] is True
    assert again.json()["is_read"] is True


def test_patch_favorite(client, seeded) -> None:
    article_id = seeded["ids"][0]

    response = client.patch(f"{BASE}/{article_id}/favorite", json={"is_favorite": True})

    assert response.status_code == 200
    assert response.json()["is_favorite"] is True


def test_patch_unknown_article_returns_404(client, seeded) -> None:
    assert client.patch(f"{BASE}/{MISSING}/read", json={"is_read": True}).status_code == 404
    assert client.patch(f"{BASE}/{MISSING}/favorite", json={"is_favorite": True}).status_code == 404


def test_patch_requires_payload(client, seeded) -> None:
    article_id = seeded["ids"][0]

    assert client.patch(f"{BASE}/{article_id}/read").status_code == 422


def test_read_all_by_feed(client, seeded) -> None:
    response = client.post(f"{BASE}/read-all", json={"feed_id": seeded["feed_id"]})

    assert response.json() == {"updated": 1}
    assert list_payload(client, is_read="false")["total"] == 1


def test_read_all_is_idempotent(client, seeded) -> None:
    payload = {"feed_id": seeded["feed_id"]}

    client.post(f"{BASE}/read-all", json=payload)
    second = client.post(f"{BASE}/read-all", json=payload)

    assert second.json() == {"updated": 0}


def test_read_all_by_folder(client, seeded) -> None:
    response = client.post(f"{BASE}/read-all", json={"folder_id": seeded["folder_id"]})

    assert response.json() == {"updated": 1}


def test_read_all_by_ids(client, seeded) -> None:
    response = client.post(f"{BASE}/read-all", json={"article_ids": seeded["ids"]})

    assert response.json() == {"updated": 2}


def test_read_all_without_scope_is_rejected(client, seeded) -> None:
    response = client.post(f"{BASE}/read-all", json={})

    assert response.status_code == 422
    assert response.json()["errors"][0]["message"].startswith("Value error")
