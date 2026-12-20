from collections.abc import Callable

import pytest
from fastapi.testclient import TestClient

OPERATIONS = {
    "create_room": ("POST", "/api/v1/rooms", {"code": "C-777", "building": "C", "floor": 7, "capacity": 10}),
    "update_room": ("PATCH", "/api/v1/rooms/2", {"capacity": 40}),
    "delete_room": ("DELETE", "/api/v1/rooms/18", None),
    "create_department": ("POST", "/api/v1/departments", {"name": "Отдел аспирантуры"}),
    "list_users": ("GET", "/api/v1/users", None),
    "all_bookings": ("GET", "/api/v1/bookings?scope=all", None),
}

MATRIX = [
    ("guest", "create_room", 401),
    ("employee", "create_room", 403),
    ("admin", "create_room", 201),
    ("guest", "update_room", 401),
    ("employee", "update_room", 403),
    ("admin", "update_room", 200),
    ("employee", "delete_room", 403),
    ("admin", "delete_room", 204),
    ("employee", "create_department", 403),
    ("admin", "create_department", 201),
    ("guest", "list_users", 401),
    ("employee", "list_users", 403),
    ("admin", "list_users", 200),
    ("guest", "all_bookings", 401),
    ("employee", "all_bookings", 200),
    ("admin", "all_bookings", 200),
]


@pytest.mark.parametrize(("role", "operation", "expected"), MATRIX)
def test_permission_matrix(
    client: TestClient, token_for: Callable[[str], dict[str, str]], role: str, operation: str, expected: int
):
    emails = {"employee": "employee3@roombook.local", "admin": "admin@roombook.local"}
    headers = token_for(emails[role]) if role in emails else {}
    method, path, body = OPERATIONS[operation]
    response = client.request(method, path, json=body, headers=headers)
    assert response.status_code == expected, response.text
