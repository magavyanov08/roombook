from datetime import UTC, datetime, timedelta

import jwt
import pytest
from fastapi.testclient import TestClient

from app.config import get_settings


def test_register_login_and_me(client: TestClient):
    payload = {
        "email": "new.teacher@roombook.local",
        "password": "Teacher2026",
        "full_name": "Асель Нурланова",
        "position": "Старший преподаватель",
        "department_id": 1,
    }
    created = client.post("/api/v1/auth/register", json=payload)
    assert created.status_code == 201
    assert created.json()["role"] == "employee"
    assert "password_hash" not in created.json()
    token = client.post("/api/v1/auth/token", data={"username": payload["email"], "password": payload["password"]})
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token.json()['access_token']}"})
    assert me.json()["full_name"] == "Асель Нурланова"
    assert client.post("/api/v1/auth/register", json=payload).status_code == 409


@pytest.mark.parametrize("password", ["short1", "onlyletters", "1234567890"])
def test_weak_password_is_422(client: TestClient, password: str):
    payload = {"email": "weak@roombook.local", "password": password, "full_name": "Тест", "department_id": 1}
    assert client.post("/api/v1/auth/register", json=payload).status_code == 422


def test_same_message_for_any_login_failure(client: TestClient):
    wrong = client.post("/api/v1/auth/token", data={"username": "employee3@roombook.local", "password": "Wrong2026"})
    absent = client.post("/api/v1/auth/token", data={"username": "nobody@roombook.local", "password": "Wrong2026"})
    assert wrong.status_code == absent.status_code == 401
    assert wrong.json()["message"] == absent.json()["message"]


def test_forged_role_is_401(client: TestClient, employee: dict[str, str]):
    token = employee["Authorization"].split()[1]
    claims = jwt.decode(token, options={"verify_signature": False})
    forged = jwt.encode({**claims, "role": "admin"}, "guessed-secret-key-guessed-secret-key-0000", algorithm="HS256")
    assert client.get("/api/v1/users", headers={"Authorization": f"Bearer {forged}"}).status_code == 401


def test_expired_access_token_is_refreshed(client: TestClient):
    tokens = client.post(
        "/api/v1/auth/token", data={"username": "employee3@roombook.local", "password": "RoomBook2026"}
    ).json()
    settings = get_settings()
    past = datetime.now(UTC) - timedelta(minutes=30)
    expired = jwt.encode(
        {"sub": "3", "role": "employee", "type": "access", "iat": past, "exp": past + timedelta(seconds=30)},
        settings.secret_key.get_secret_value(),
        algorithm=settings.jwt_algorithm,
    )
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {expired}"}).status_code == 401
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["access_token"]}).status_code == 401
    renewed = client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert renewed.status_code == 200
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {renewed.json()['access_token']}"})
    assert me.json()["email"] == "employee3@roombook.local"


def test_admin_cannot_demote_self(client: TestClient, admin: dict[str, str]):
    response = client.patch("/api/v1/users/1", json={"role": "employee"}, headers=admin)
    assert response.status_code == 409


def test_cors_allows_only_listed_origins(client: TestClient):
    headers = {"Access-Control-Request-Method": "POST"}
    good = client.options("/api/v1/rooms", headers={**headers, "Origin": "http://localhost:5173"})
    bad = client.options("/api/v1/rooms", headers={**headers, "Origin": "https://evil.example"})
    assert good.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert "access-control-allow-origin" not in bad.headers


def login_pair(client: TestClient, email: str) -> dict[str, str]:
    return client.post("/api/v1/auth/token", data={"username": email, "password": "RoomBook2026"}).json()


def test_refresh_token_is_single_use(client: TestClient):
    tokens = login_pair(client, "employee5@roombook.local")
    first = client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert first.status_code == 200
    reused = client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert reused.status_code == 401
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": first.json()["refresh_token"]}).status_code == 200


def test_logout_revokes_refresh_token(client: TestClient):
    tokens = login_pair(client, "employee5@roombook.local")
    assert client.post("/api/v1/auth/logout", json={"refresh_token": tokens["refresh_token"]}).status_code == 204
    assert client.post("/api/v1/auth/logout", json={"refresh_token": tokens["refresh_token"]}).status_code == 204
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]}).status_code == 401


def test_blocking_user_revokes_sessions(client: TestClient, admin: dict[str, str]):
    tokens = login_pair(client, "employee6@roombook.local")
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {tokens['access_token']}"}).json()
    assert client.patch(f"/api/v1/users/{me['id']}", json={"is_active": False}, headers=admin).status_code == 200
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]}).status_code == 401
    assert (
        client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {tokens['access_token']}"}).status_code == 401
    )
