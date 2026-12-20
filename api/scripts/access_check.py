import base64
import json
from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def login(email: str) -> dict[str, str]:
    response = client.post("/api/v1/auth/token", data={"username": email, "password": "RoomBook2026"})
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


employee = login("employee3@roombook.local")
admin = login("admin@roombook.local")
stamp = datetime.now(UTC).strftime("%H%M%S")

checks = [
    ("POST", "/api/v1/departments", {"name": f"Отдел проверки {stamp}"}),
    ("PATCH", "/api/v1/departments/5", {"name": "Лаборатория физики"}),
    ("POST", "/api/v1/equipment", {"name": f"Документ-камера {stamp}"}),
    ("POST", "/api/v1/rooms", {"code": f"C-9{stamp[-2:]}", "building": "C", "floor": 9, "capacity": 20}),
    ("PATCH", "/api/v1/rooms/18", {"description": "Закрыта на ремонт до весны"}),
    ("PATCH", "/api/v1/users/12", {"is_active": True}),
    ("GET", "/api/v1/users", None),
]

print("| Запрос | Без токена | Сотрудник | Администратор |")
print("|---|---|---|---|")
for method, path, body in checks:
    codes = [client.request(method, path, json=body, headers=headers).status_code for headers in ({}, employee, admin)]
    print(f"| `{method} {path}` | {codes[0]} | {codes[1]} | {codes[2]} |")

created = client.post(
    "/api/v1/rooms", json={"code": "C-990", "building": "C", "floor": 9, "capacity": 5}, headers=admin
)
room_id = created.json()["id"]
codes = [client.delete(f"/api/v1/rooms/{room_id}", headers=headers).status_code for headers in ({}, employee, admin)]
print(f"| `DELETE /api/v1/rooms/{{id}}` | {codes[0]} | {codes[1]} | {codes[2]} |")
created = client.post("/api/v1/departments", json={"name": f"Временный отдел {stamp}"}, headers=admin)
department_id = created.json()["id"]
codes = [
    client.delete(f"/api/v1/departments/{department_id}", headers=headers).status_code
    for headers in ({}, employee, admin)
]
print(f"| `DELETE /api/v1/departments/{{id}}` | {codes[0]} | {codes[1]} | {codes[2]} |")

start = (datetime.now(UTC) + timedelta(days=5)).replace(hour=3, minute=0, second=0, microsecond=0)
booking = {"room_id": 3, "title": "Проверка доступа", "starts_at": start.isoformat()}
booking["ends_at"] = (start + timedelta(hours=1)).isoformat()
codes = [client.post("/api/v1/bookings", json=booking, headers=headers).status_code for headers in ({}, employee)]
print(f"| `POST /api/v1/bookings` | {codes[0]} | {codes[1]} | — (то же правило) |")

print("\nIDOR")
own = client.get("/api/v1/bookings", headers=employee).json()["items"][0]["id"]
other = login("employee4@roombook.local")
print(f"  GET /api/v1/bookings/{own} владельцем: {client.get(f'/api/v1/bookings/{own}', headers=employee).status_code}")
response = client.get(f"/api/v1/bookings/{own}", headers=other)
print(f"  тот же id другим сотрудником: {response.status_code} {response.json()['message']}")
print(f"  несуществующий id 999999: {client.get('/api/v1/bookings/999999', headers=other).status_code}")
response = client.patch(f"/api/v1/bookings/{own}", json={"status": "cancelled"}, headers=other)
print(f"  отмена чужой брони: {response.status_code}")
print(f"  администратор читает чужую: {client.get(f'/api/v1/bookings/{own}', headers=admin).status_code}")

print("\nПодделка токена")
token = employee["Authorization"].split()[1]
head, payload, signature = token.split(".")
claims = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
print(f"  исходные claims: {claims}")
claims["role"] = "admin"
forged_payload = base64.urlsafe_b64encode(json.dumps(claims).encode()).rstrip(b"=").decode()
forged = {"Authorization": f"Bearer {head}.{forged_payload}.{signature}"}
response = client.get("/api/v1/users", headers=forged)
print(f"  role=admin с прежней подписью: {response.status_code} {response.json()['message']}")
response = client.get("/api/v1/auth/me", headers=employee)
print(f"  роль берётся из БД, а не из токена: /auth/me -> {response.json()['role']}")

print("\nВход")
for email, password in (("employee3@roombook.local", "wrong-pass"), ("nobody@roombook.local", "RoomBook2026")):
    response = client.post("/api/v1/auth/token", data={"username": email, "password": password})
    print(f"  {email} / неверные данные: {response.status_code} {response.json()['message']}")

print("\nSQL-инъекция в поиске")
for q in ("A-1", "' OR 1=1 --"):
    response = client.get("/api/v1/rooms", params={"q": q, "size": 50})
    print(f"  q={q!r}: {response.status_code}, найдено {response.json()['total']}")

print("\nCORS")
for origin in ("http://localhost:5173", "https://evil.example"):
    response = client.options("/api/v1/rooms", headers={"Origin": origin, "Access-Control-Request-Method": "POST"})
    allowed = response.headers.get("access-control-allow-origin", "нет заголовка")
    print(f"  preflight с {origin}: {response.status_code}, Access-Control-Allow-Origin: {allowed}")
