import os
from collections.abc import Callable, Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path

os.environ.setdefault("ROOMBOOK_SECRET_KEY", "test-only-secret-key-not-used-anywhere-else-0123456789")
os.environ.setdefault("ROOMBOOK_CORS_ORIGINS", '["http://localhost:5173"]')
os.environ.setdefault(
    "ROOMBOOK_DATABASE_URL",
    os.environ.get("ROOMBOOK_TEST_DATABASE_URL", "postgresql+psycopg://postgres@localhost:5432/roombook_test"),
)

import psycopg
import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session

from app.db import get_db
from app.main import app

ROOT = Path(__file__).resolve().parents[1]
ADMIN_URL = os.environ.get("ROOMBOOK_TEST_ADMIN_URL", "postgresql://postgres@localhost:5432/postgres")
TEST_DB = "roombook_test"
TEST_URL = os.environ.get("ROOMBOOK_TEST_DATABASE_URL", f"postgresql+psycopg://postgres@localhost:5432/{TEST_DB}")


@pytest.fixture(scope="session")
def engine() -> Iterator[Engine]:
    with psycopg.connect(ADMIN_URL, autocommit=True) as admin:
        admin.execute(f"DROP DATABASE IF EXISTS {TEST_DB} WITH (FORCE)")
        admin.execute(f"CREATE DATABASE {TEST_DB}")
    config = Config(str(ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(ROOT / "migrations"))
    config.attributes["database_url"] = TEST_URL
    command.upgrade(config, "head")
    seed = (ROOT.parent / "db" / "seed.sql").read_text(encoding="utf-8")
    with psycopg.connect(TEST_URL.replace("+psycopg", ""), autocommit=True) as connection:
        connection.execute(seed)
    test_engine = create_engine(TEST_URL)
    yield test_engine
    test_engine.dispose()


@pytest.fixture
def session(engine: Engine) -> Iterator[Session]:
    with engine.connect() as connection:
        transaction = connection.begin()
        test_session = Session(bind=connection, expire_on_commit=False, join_transaction_mode="create_savepoint")
        yield test_session
        test_session.close()
        transaction.rollback()


@pytest.fixture
def client(session: Session) -> Iterator[TestClient]:
    app.dependency_overrides[get_db] = lambda: session
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def slot() -> Callable[..., dict[str, str]]:
    def make(days: int = 3, hour: int = 4, minutes: int = 60) -> dict[str, str]:
        start = (datetime.now(UTC) + timedelta(days=days)).replace(hour=hour, minute=0, second=0, microsecond=0)
        return {"starts_at": start.isoformat(), "ends_at": (start + timedelta(minutes=minutes)).isoformat()}

    return make


@pytest.fixture
def token_for(client: TestClient) -> Callable[[str], dict[str, str]]:
    def login(email: str, password: str = "RoomBook2026") -> dict[str, str]:
        response = client.post("/api/v1/auth/token", data={"username": email, "password": password})
        assert response.status_code == 200, response.text
        return {"Authorization": f"Bearer {response.json()['access_token']}"}

    return login


@pytest.fixture
def admin(token_for: Callable[[str], dict[str, str]]) -> dict[str, str]:
    return token_for("admin@roombook.local")


@pytest.fixture
def employee(token_for: Callable[[str], dict[str, str]]) -> dict[str, str]:
    return token_for("employee3@roombook.local")


@pytest.fixture
def other_employee(token_for: Callable[[str], dict[str, str]]) -> dict[str, str]:
    return token_for("employee4@roombook.local")
