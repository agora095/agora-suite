"""HTTP surface contracts that do not require a database."""
from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app


def test_health_and_root_are_public() -> None:
    with TestClient(app) as client:
        health = client.get("/healthz")
        assert health.status_code == 200
        assert health.json() == {"status": "ok"}

        root = client.get("/")
        assert root.status_code == 200
        assert root.json()["message"] == "Agora API is running"


def test_office_requires_a_bearer_token() -> None:
    with TestClient(app) as client:
        response = client.get("/api/v1/office/files")

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "unauthorized"


def test_office_workspace_contract_is_documented() -> None:
    schema = app.openapi()["components"]["schemas"]["OfficeWorkspace"]
    assert schema["properties"]["files"]["type"] == "array"

    office_file = app.openapi()["components"]["schemas"]["OfficeFile"]
    assert {"id", "kind", "name", "createdAt", "updatedAt", "starred", "data"} <= set(
        office_file["properties"]
    )
    assert set(office_file["properties"]["kind"]["enum"]) == {"doc", "sheet", "slides"}


def test_office_routes_expose_workspace_and_file_operations() -> None:
    paths = app.openapi()["paths"]
    assert set(paths["/api/v1/office/files"]) == {"get", "put"}
    assert set(paths["/api/v1/office/files/{file_id}"]) == {"get", "put", "delete"}


def test_login_validation_happens_before_database_access() -> None:
    with TestClient(app) as client:
        response = client.post("/api/v1/auth/login", json={"login_id": "", "password": ""})

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"
