from datetime import UTC, datetime
from uuid import UUID

from app.models.article import Article
from app.models.feed import Feed
from app.models.folder import Folder

BASE = "/api/v1/folders"


def test_create_folder_trims_the_name(client) -> None:
    response = client.post(BASE, json={"name": "  Tecnologia  "})

    assert response.status_code == 201
    assert response.json()["name"] == "Tecnologia"


def test_create_folder_rejects_blank_name(client) -> None:
    assert client.post(BASE, json={"name": "   "}).status_code == 422


def test_create_folder_rejects_duplicate_name(client) -> None:
    client.post(BASE, json={"name": "Tech"})
    response = client.post(BASE, json={"name": "Tech"})

    assert response.status_code == 409


def test_list_folders_returns_feed_and_unread_counts(client, session) -> None:
    folder = Folder(name="Tech")
    session.add(folder)
    session.flush()
    feed = Feed(title="Feed", url="https://a.test/rss", folder_id=folder.id)
    session.add(feed)
    session.flush()
    session.add_all(
        [
            Article(
                feed_id=feed.id,
                title=f"Article {index}",
                link=f"https://a.test/{index}",
                guid=f"g{index}",
                published_at=datetime.now(UTC),
                is_read=index == 2,
            )
            for index in range(3)
        ]
    )
    session.flush()

    payload = client.get(BASE).json()
    row = next(item for item in payload if item["name"] == "Tech")

    assert (row["feeds_count"], row["unread_count"]) == (1, 2)


def test_list_folders_paginates(client) -> None:
    for name in ("A", "B", "C"):
        client.post(BASE, json={"name": name})

    assert len(client.get(BASE, params={"limit": 2}).json()) == 2
    assert client.get(BASE, params={"limit": 0}).status_code == 422


def test_get_folder_by_id(client) -> None:
    created = client.post(BASE, json={"name": "Detail"}).json()

    response = client.get(f"{BASE}/{created['id']}")

    assert response.status_code == 200
    assert response.json() == created


def test_get_unknown_folder_returns_404(client) -> None:
    response = client.get(f"{BASE}/00000000-0000-0000-0000-000000000000")

    assert response.status_code == 404


def test_rename_folder(client) -> None:
    folder_id = client.post(BASE, json={"name": "Old"}).json()["id"]

    response = client.patch(f"{BASE}/{folder_id}", json={"name": "New"})

    assert response.status_code == 200
    assert response.json()["name"] == "New"


def test_rename_folder_returns_404(client) -> None:
    response = client.patch(f"{BASE}/00000000-0000-0000-0000-000000000000", json={"name": "New"})

    assert response.status_code == 404


def test_delete_folder_keeps_its_feeds(client, session) -> None:
    folder_id = client.post(BASE, json={"name": "Temp"}).json()["id"]
    feed = Feed(title="Feed", url="https://b.test/rss", folder_id=UUID(folder_id))
    session.add(feed)
    session.flush()

    assert client.delete(f"{BASE}/{folder_id}").status_code == 204

    session.expire_all()
    assert session.get(Feed, feed.id).folder_id is None
