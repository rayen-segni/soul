"""Waitlist persistence using parameterized Psycopg queries."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from psycopg import AsyncConnection


class WaitlistRepository:
    """Data access layer for product waitlist entries."""

    async def create(
        self,
        conn: AsyncConnection[dict[str, Any]],
        *,
        product_id: UUID,
        user_id: UUID | None,
        first_name: str,
        last_name: str,
        phone: str,
        selected_color: str | None,
        selected_size: str | None,
    ) -> dict[str, Any]:
        async with conn.cursor() as cur:
            await cur.execute(
                """
                INSERT INTO waitlist_entries (
                    product_id, user_id, first_name, last_name, phone,
                    selected_color, selected_size
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                RETURNING id, product_id, user_id, first_name, last_name, phone,
                    selected_color, selected_size, created_at;
                """,
                (
                    product_id,
                    user_id,
                    first_name,
                    last_name,
                    phone,
                    selected_color,
                    selected_size,
                ),
            )
            row = await cur.fetchone()
            assert row is not None
            return row

    async def list_entries(
        self,
        conn: AsyncConnection[dict[str, Any]],
        *,
        limit: int,
        offset: int,
    ) -> tuple[list[dict[str, Any]], int]:
        async with conn.cursor() as cur:
            await cur.execute("SELECT COUNT(*) AS total FROM waitlist_entries;")
            count_row = await cur.fetchone()
            total = int(count_row["total"]) if count_row else 0

            await cur.execute(
                """
                SELECT e.id, e.product_id, p.name AS product_name,
                    p.reference AS product_reference, e.user_id, e.first_name,
                    e.last_name, e.phone, e.selected_color, e.selected_size,
                    e.created_at
                FROM waitlist_entries AS e
                JOIN products AS p ON p.id = e.product_id
                ORDER BY e.created_at DESC, e.id ASC
                LIMIT %s OFFSET %s;
                """,
                (limit, offset),
            )
            return list(await cur.fetchall()), total
