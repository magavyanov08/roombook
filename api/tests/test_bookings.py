from collections.abc import Callable
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

Slot = Callable[..., dict[str, str]]


def book(client: TestClient, headers: dict[str, str], room_id: int, period: dict[str, str], title: str = "Семинар"):
    return client.post("/api/v1/bookings", json={"room_id": room_id, "title": title, **period}, headers=headers)


def test_employee_creates_booking(client: TestClient, employee: dict[str, str], slot: Slot):
    response = book(client, employee, 2, slot())
    assert response.status_code == 201
    body = response.json()
    assert body["room"] == {"id": 2, "code": "A-102", "building": "A"}
    assert body["user"]["full_name"]
    assert body["status"] == "active"
    assert client.get(f"/api/v1/bookings/{body['id']}", headers=employee).status_code == 200


def test_overlapping_booking_is_409(client: TestClient, employee: dict[str, str], admin: dict[str, str], slot: Slot):
    assert book(client, employee, 2, slot(hour=4, minutes=90)).status_code == 201
    response = book(client, admin, 2, slot(hour=5, minutes=60), "Пересечение")
    assert response.status_code == 409
    assert "A-102 занята" in response.json()["message"]


def test_adjacent_and_other_room_are_allowed(client: TestClient, employee: dict[str, str], slot: Slot):
    assert book(client, employee, 2, slot(hour=4)).status_code == 201
    assert book(client, employee, 2, slot(hour=5)).status_code == 201
    assert book(client, employee, 2, slot(hour=3)).status_code == 201
    assert book(client, employee, 3, slot(hour=4)).status_code == 201


def test_cancelled_booking_frees_room(client: TestClient, employee: dict[str, str], admin: dict[str, str], slot: Slot):
    created = book(client, employee, 2, slot()).json()
    cancel = client.patch(f"/api/v1/bookings/{created['id']}", json={"status": "cancelled"}, headers=employee)
    assert cancel.json()["status"] == "cancelled"
    assert book(client, admin, 2, slot()).status_code == 201
    again = client.patch(f"/api/v1/bookings/{created['id']}", json={"status": "cancelled"}, headers=employee)
    assert again.status_code == 409


def test_move_into_busy_slot_is_409(client: TestClient, employee: dict[str, str], admin: dict[str, str], slot: Slot):
    book(client, admin, 2, slot(hour=6))
    mine = book(client, employee, 2, slot(hour=4)).json()
    response = client.patch(f"/api/v1/bookings/{mine['id']}", json=slot(hour=6), headers=employee)
    assert response.status_code == 409


def test_database_rejects_overlap_without_service(session: Session):
    start = datetime.now(UTC) + timedelta(days=10)
    insert = text(
        "INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at) VALUES (4, 3, 'Обход сервиса', :s, :e)"
    )
    session.execute(insert, {"s": start, "e": start + timedelta(hours=1)})
    with pytest.raises(IntegrityError, match="bookings_no_overlap"):
        session.execute(insert, {"s": start + timedelta(minutes=30), "e": start + timedelta(hours=2)})


@pytest.mark.parametrize(
    ("change", "field"),
    [
        ({"minutes": 10}, "ends_at"),
        ({"minutes": 9 * 60}, "ends_at"),
        ({"days": -1}, "starts_at"),
        ({"days": 120}, "starts_at"),
    ],
)
def test_booking_period_rules_are_422(
    client: TestClient, employee: dict[str, str], slot: Slot, change: dict[str, int], field: str
):
    response = book(client, employee, 2, slot(**change))
    assert response.status_code == 422
    assert field in {item["field"] for item in response.json()["details"]}


def test_inactive_room_cannot_be_booked(client: TestClient, employee: dict[str, str], slot: Slot):
    response = book(client, employee, 18, slot())
    assert response.status_code == 422
    assert response.json()["details"][0]["field"] == "room_id"


def test_foreign_booking_is_404(
    client: TestClient, employee: dict[str, str], other_employee: dict[str, str], slot: Slot
):
    created = book(client, employee, 2, slot()).json()
    assert client.get(f"/api/v1/bookings/{created['id']}", headers=other_employee).status_code == 404
    cancel = client.patch(f"/api/v1/bookings/{created['id']}", json={"status": "cancelled"}, headers=other_employee)
    assert cancel.status_code == 404
    assert client.get("/api/v1/bookings/999999", headers=other_employee).status_code == 404


def test_scope_all_only_for_admin(client: TestClient, employee: dict[str, str], admin: dict[str, str]):
    mine = client.get("/api/v1/bookings", params={"scope": "all", "size": 50}, headers=employee).json()
    everything = client.get("/api/v1/bookings", params={"scope": "all", "size": 50}, headers=admin).json()
    assert {item["user"]["id"] for item in mine["items"]} == {3}
    assert everything["total"] > mine["total"]


def test_room_schedule_shows_new_booking(client: TestClient, employee: dict[str, str], slot: Slot):
    period = slot(days=2)
    book(client, employee, 5, period)
    schedule = client.get("/api/v1/rooms/5/bookings").json()
    assert period["starts_at"].replace("+00:00", "Z") in {item["starts_at"] for item in schedule["items"]}
