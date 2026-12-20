from collections.abc import Callable

from fastapi.testclient import TestClient

Slot = Callable[..., dict[str, str]]


def test_rooms_filters(client: TestClient):
    response = client.get("/api/v1/rooms", params={"min_capacity": 30, "equipment": [1], "sort": "capacity"})
    assert response.status_code == 200
    items = response.json()["items"]
    assert items
    assert all(room["capacity"] >= 30 for room in items)
    assert all(1 in {item["id"] for item in room["equipment"]} for room in items)
    assert [room["capacity"] for room in items] == sorted(room["capacity"] for room in items)


def test_inactive_rooms_hidden_by_default(client: TestClient):
    codes = {room["code"] for room in client.get("/api/v1/rooms", params={"size": 50}).json()["items"]}
    assert "C-202" not in codes
    everything = client.get("/api/v1/rooms", params={"size": 50, "include_inactive": True}).json()
    assert "C-202" in {room["code"] for room in everything["items"]}


def test_free_filter_excludes_busy_room(client: TestClient, employee: dict[str, str], slot: Slot):
    period = slot(days=4)
    client.post("/api/v1/bookings", json={"room_id": 7, "title": "Защита", **period}, headers=employee)
    free = client.get(
        "/api/v1/rooms", params={"free_from": period["starts_at"], "free_to": period["ends_at"], "size": 50}
    )
    assert 7 not in {room["id"] for room in free.json()["items"]}


def test_free_filter_validation(client: TestClient, slot: Slot):
    period = slot()
    response = client.get("/api/v1/rooms", params={"free_from": period["ends_at"], "free_to": period["starts_at"]})
    assert response.status_code == 422
    assert response.json()["details"][0]["field"] == "free_to"


def test_admin_creates_room_with_equipment(client: TestClient, admin: dict[str, str]):
    payload = {"code": " c-305 ", "building": "c", "floor": 3, "capacity": 24, "equipment": [{"equipment_id": 1}]}
    response = client.post("/api/v1/rooms", json=payload, headers=admin)
    assert response.status_code == 201
    body = response.json()
    assert body["code"] == "C-305"
    assert body["building"] == "C"
    assert body["equipment"][0]["quantity"] == 1


def test_duplicate_room_code_is_409(client: TestClient, admin: dict[str, str]):
    payload = {"code": "A-101", "building": "A", "floor": 1, "capacity": 10}
    assert client.post("/api/v1/rooms", json=payload, headers=admin).status_code == 409


def test_room_schema_violation_is_422(client: TestClient, admin: dict[str, str]):
    payload = {"code": "101", "building": "A", "floor": 1, "capacity": 0, "equipment": [{"equipment_id": 99}]}
    response = client.post("/api/v1/rooms", json=payload, headers=admin)
    assert response.status_code == 422
    assert {"code", "capacity"} <= {item["field"] for item in response.json()["details"]}


def test_unknown_room_is_404(client: TestClient):
    assert client.get("/api/v1/rooms/999999").status_code == 404
    assert client.get("/api/v1/rooms/999999/bookings").status_code == 404


def test_patch_replaces_equipment(client: TestClient, admin: dict[str, str]):
    response = client.patch("/api/v1/rooms/1", json={"equipment": [{"equipment_id": 2, "quantity": 3}]}, headers=admin)
    assert response.status_code == 200
    assert response.json()["equipment"] == [{"id": 2, "name": "Маркерная доска", "quantity": 3}]


def test_room_with_bookings_cannot_be_deleted(client: TestClient, admin: dict[str, str]):
    response = client.delete("/api/v1/rooms/1", headers=admin)
    assert response.status_code == 409
