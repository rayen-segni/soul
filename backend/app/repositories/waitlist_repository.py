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
        delivery_number: str | None,
        selected_color: str | None,
        selected_size: str | None,
    ) -> dict[str, Any]:
        async with conn.cursor() as cur:
            await cur.execute(
                """
                INSERT INTO waitlist_entries (
                    product_id, user_id, first_name, last_name, phone, delivery_number,
                    selected_color, selected_size
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING id, product_id, user_id, first_name, last_name, phone,
                    COALESCE(delivery_number, phone) AS delivery_number,
                    selected_color, selected_size, created_at;
                """,
                (
                    product_id,
                    user_id,
                    first_name,
                    last_name,
                    phone,
                    delivery_number,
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
        product_id: UUID | None,
        limit: int,
        offset: int,
    ) -> tuple[list[dict[str, Any]], int]:
        count_where_clause = ""
        entry_where_clause = ""
        params: list[Any] = []
        if product_id is not None:
            count_where_clause = "WHERE product_id = %s"
            entry_where_clause = "WHERE e.product_id = %s"
            params.append(product_id)
        async with conn.cursor() as cur:
            await cur.execute(
                f"SELECT COUNT(*) AS total FROM waitlist_entries {count_where_clause};",
                params,
            )
            count_row = await cur.fetchone()
            total = int(count_row["total"]) if count_row else 0

            await cur.execute(
                f"""
                SELECT e.id, e.product_id, p.name AS product_name,
                    p.reference AS product_reference, e.user_id, e.first_name,
                    e.last_name, e.phone,
                    COALESCE(e.delivery_number, e.phone) AS delivery_number,
                    e.selected_color, e.selected_size,
                    e.created_at
                FROM waitlist_entries AS e
                JOIN products AS p ON p.id = e.product_id
                {entry_where_clause}
                ORDER BY e.created_at DESC, e.id ASC
                LIMIT %s OFFSET %s;
                """,
                [*params, limit, offset],
            )
            return list(await cur.fetchall()), total
