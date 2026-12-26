"""Pytest fixtures providing isolated PostgreSQL test database, app client, and actors."""

from __future__ import annotations

import fcntl
import os
from collections.abc import AsyncIterator, Iterator
from decimal import Decimal
from pathlib import Path
from typing import Any

import httpx
import pytest
import pytest_asyncio
from alembic import command
from alembic.config import Config
from psycopg import AsyncConnection
from psycopg.rows import dict_row

from app.core.config import Settings, get_settings
from app.core.security import create_access_token, hash_password
from app.main import create_app
from app.repositories.product_repository import ProductRepository
from app.repositories.user_repository import UserRepository
from app.schemas.common import UserRole


def _build_test_settings(pictures_dir: Path) -> Settings:
    base = get_settings()
    test_db_url = base.test_database_url
    if not test_db_url:
        raise RuntimeError(
            "TEST_DATABASE_URL must be configured so tests do not touch "
            "the development or production database."
        )
    if test_db_url == base.database_url:
        raise RuntimeError("TEST_DATABASE_URL must point to a separate database from DATABASE_URL.")

    return Settings(
        app_env="testing",
        app_name=base.app_name,
        api_v1_prefix=base.api_v1_prefix,
        database_url=test_db_url,
        test_database_url=test_db_url,
        db_pool_min_size=2,
        db_pool_max_size=10,
        db_pool_timeout=15.0,
        jwt_secret_key=base.jwt_secret_key,
        jwt_algorithm=base.jwt_algorithm,
        access_token_expire_minutes=base.access_token_expire_minutes,
        cors_origins=base.cors_origins,
        pictures_dir=pictures_dir,
        max_picture_size_bytes=base.max_picture_size_bytes,
    )


@pytest.fixture(scope="session")
def test_settings(tmp_path_factory: pytest.TempPathFactory) -> Settings:
    return _build_test_settings(tmp_path_factory.mktemp("pcitures"))


@pytest.fixture(scope="session", autouse=True)
def serialize_test_db_runs() -> Iterator[None]:
    """Serialize concurrent pytest runs sharing `soul_test_db` (e.g., IDE + CLI)."""
    lock_path = Path("/tmp/soul_backend_test_db.lock")
    with lock_path.open("w") as lock_file:
        fcntl.flock(lock_file.fileno(), fcntl.LOCK_EX)
        try:
            yield
        finally:
            fcntl.flock(lock_file.fileno(), fcntl.LOCK_UN)


@pytest.fixture(scope="session", autouse=True)
def apply_test_migrations(
    serialize_test_db_runs: None, test_settings: Settings
) -> None:
    """Apply Alembic migrations cleanly against the isolated test database."""
    prev = os.environ.get("ALEMBIC_DATABASE_URL")
    os.environ["ALEMBIC_DATABASE_URL"] = test_settings.database_url
    try:
        backend_root = Path(__file__).resolve().parents[1]
        alembic_cfg = Config(str(backend_root / "alembic.ini"))
        alembic_cfg.set_main_option(
            "script_location", str(backend_root / "app" / "db" / "migrations")
        )
        alembic_cfg.set_main_option("prepend_sys_path", str(backend_root))
        command.upgrade(alembic_cfg, "head")
    finally:
        if prev is None:
            os.environ.pop("ALEMBIC_DATABASE_URL", None)
        else:
            os.environ["ALEMBIC_DATABASE_URL"] = prev


@pytest_asyncio.fixture
async def clean_db(test_settings: Settings) -> AsyncIterator[None]:
    """Truncate all application tables before each test for deterministic isolation."""
    async with await AsyncConnection.connect(
        test_settings.database_url, row_factory=dict_row
    ) as conn, conn.transaction():
        await conn.execute(
            "TRUNCATE TABLE waitlist_entries, feedbacks, orders, products, users "
            "RESTART IDENTITY CASCADE;"
        )
    yield


@pytest_asyncio.fixture
async def app(test_settings: Settings, clean_db: None) -> AsyncIterator[Any]:
    """Create a FastAPI app instance with an active test DB pool."""
    application = create_app(test_settings)
    async with application.router.lifespan_context(application):
        yield application


@pytest_asyncio.fixture
async def client(app: Any) -> AsyncIterator[httpx.AsyncClient]:
    """Async HTTP test client bound to the ASGI application."""
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as ac:
        yield ac


@pytest_asyncio.fixture
async def db_conn(
    test_settings: Settings, clean_db: None
) -> AsyncIterator[AsyncConnection[dict[str, Any]]]:
    """Direct async database connection for test setup and state assertions."""
    async with await AsyncConnection.connect(
        test_settings.database_url, row_factory=dict_row
    ) as conn:
        yield conn


@pytest_asyncio.fixture
async def admin_user(db_conn: AsyncConnection[dict[str, Any]]) -> dict[str, Any]:
    repo = UserRepository()
    async with db_conn.transaction():
        return await repo.create(
            db_conn,
            first_name="Admin",
            last_name="Soul",
            age=30,
            phone="+21699000001",
            home_address="1 HQ Street, Tunis",
            role=UserRole.ADMIN.value,
            password_hash=hash_password("AdminPass123!"),
            is_active=True,
        )


@pytest_asyncio.fixture
async def regular_user(db_conn: AsyncConnection[dict[str, Any]]) -> dict[str, Any]:
    repo = UserRepository()
    async with db_conn.transaction():
        return await repo.create(
            db_conn,
            first_name="Amira",
            last_name="Trabelsi",
            age=24,
            phone="+21699000002",
            home_address="10 Avenue Bourguiba, Tunis",
            role=UserRole.USER.value,
            password_hash=hash_password("UserPass123!"),
            is_active=True,
        )


@pytest_asyncio.fixture
async def other_user(db_conn: AsyncConnection[dict[str, Any]]) -> dict[str, Any]:
    repo = UserRepository()
    async with db_conn.transaction():
        return await repo.create(
            db_conn,
            first_name="Youssef",
            last_name="Mansouri",
            age=27,
            phone="+21699000003",
            home_address="55 Rue de la Liberte, Sfax",
            role=UserRole.USER.value,
            password_hash=hash_password("OtherPass123!"),
            is_active=True,
        )


@pytest.fixture
def admin_headers(admin_user: dict[str, Any]) -> dict[str, str]:
    token, _ = create_access_token(
        user_id=admin_user["id"],
        role=admin_user["role"],
        token_version=int(admin_user["token_version"]),
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def user_headers(regular_user: dict[str, Any]) -> dict[str, str]:
    token, _ = create_access_token(
        user_id=regular_user["id"],
        role=regular_user["role"],
        token_version=int(regular_user["token_version"]),
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def other_user_headers(other_user: dict[str, Any]) -> dict[str, str]:
    token, _ = create_access_token(
        user_id=other_user["id"],
        role=other_user["role"],
        token_version=int(other_user["token_version"]),
    )
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def sample_product(db_conn: AsyncConnection[dict[str, Any]]) -> dict[str, Any]:
    repo = ProductRepository()
    async with db_conn.transaction():
        return await repo.create(
            db_conn,
            reference="SOUL-HD-001",
            name="Soul Heavyweight Hoodie",
            unit_price=Decimal("149.50"),
            quantity=10,
            available_colors=["Black", "Sand"],
            available_sizes=["S", "M", "L", "XL"],
            description="480gsm organic cotton oversized hoodie.",
            is_active=True,
        )


@pytest_asyncio.fixture
async def inactive_product(db_conn: AsyncConnection[dict[str, Any]]) -> dict[str, Any]:
    repo = ProductRepository()
    async with db_conn.transaction():
        return await repo.create(
            db_conn,
            reference="SOUL-ARCH-002",
            name="Archived Capsule Tee",
            unit_price=Decimal("69.00"),
            quantity=5,
            available_colors=["White"],
            available_sizes=["M", "L"],
            description="Discontinued capsule piece.",
            is_active=False,
        )
