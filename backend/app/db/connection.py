"""PostgreSQL asynchronous connection pool management using Psycopg 3."""

from __future__ import annotations

from collections.abc import AsyncIterator
from typing import Any

from fastapi import Request
from psycopg import AsyncConnection
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool

from app.core.config import Settings


def create_db_pool(settings: Settings) -> AsyncConnectionPool[AsyncConnection[dict[str, Any]]]:
    """Instantiate an unopened Psycopg 3 AsyncConnectionPool configured with dict_row."""
    return AsyncConnectionPool(
        conninfo=settings.database_url,
        min_size=settings.db_pool_min_size,
        max_size=settings.db_pool_max_size,
        timeout=settings.db_pool_timeout,
        open=False,
        kwargs={"row_factory": dict_row},
    )


async def get_db_connection(request: Request) -> AsyncIterator[AsyncConnection[dict[str, Any]]]:
    """FastAPI dependency yielding an async database connection from the app pool."""
    pool: AsyncConnectionPool[AsyncConnection[dict[str, Any]]] = request.app.state.db_pool
    async with pool.connection() as conn:
        yield conn
