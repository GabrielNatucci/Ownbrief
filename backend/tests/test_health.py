from sqlalchemy.exc import OperationalError

from app.core.database import get_db
from app.main import app


class BrokenSession:
    def execute(self, *args, **kwargs):
        raise OperationalError("SELECT 1", {}, Exception("connection refused"))


def test_health_checks_the_database(client) -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "version": "0.1.0", "database": "ok"}


def test_health_returns_503_when_database_is_down(client) -> None:
    def broken_db():
        yield BrokenSession()

    app.dependency_overrides[get_db] = broken_db

    response = client.get("/health")

    assert response.status_code == 503
    assert response.json() == {"detail": "database unavailable"}


def test_domain_errors_use_the_same_shape(client) -> None:
    response = client.patch(
        "/api/v1/folders/00000000-0000-0000-0000-000000000000", json={"name": "x"}
    )

    assert response.status_code == 404
    assert response.json() == {"detail": "Folder not found"}


def test_validation_errors_expose_field_and_message(client) -> None:
    response = client.post("/api/v1/folders", json={"name": ""})

    assert response.status_code == 422
    body = response.json()
    assert body["detail"] == "Validation failed"
    assert body["errors"] == [
        {"field": "body.name", "message": "String should have at least 1 character"}
    ]
