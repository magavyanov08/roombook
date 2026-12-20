from fastapi.testclient import TestClient


def test_error_format_and_request_id(client: TestClient):
    response = client.get("/api/v1/rooms/999999", headers={"X-Request-ID": "test-request-0001"})
    body = response.json()
    assert set(body) == {"code", "message", "details", "request_id"}
    assert body["code"] == "not_found"
    assert body["request_id"] == response.headers["x-request-id"] == "test-request-0001"


def test_validation_error_has_no_input_echo(client: TestClient):
    response = client.get("/api/v1/rooms", params={"min_capacity": "много"})
    detail = response.json()["details"][0]
    assert response.status_code == 422
    assert detail == {"field": "min_capacity", "message": detail["message"], "location": "query"}


def test_security_headers(client: TestClient):
    response = client.get("/api/v1/health")
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"


def test_directory_delete_in_use_is_409(client: TestClient, admin: dict[str, str]):
    assert client.delete("/api/v1/departments/1", headers=admin).status_code == 409
    assert client.post("/api/v1/equipment", json={"name": "проектор"}, headers=admin).status_code == 409
