"""Feedback database repository using parameterized Psycopg 3 SQL queries."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from psycopg import AsyncConnection

FEEDBACK_COLUMNS = (
    "id, user_id, product_id, content, rating, "
    "(user_id IS NULL) AS is_anonymous, created_at, updated_at"
)

ALLOWED_UPDATE_COLUMNS = {
    "content",
    "rating",
}


class FeedbackRepository:
    """Data access layer for `feedbacks` table."""

    async def create(
        self,
        conn: AsyncConnection[dict[str, Any]],
        *,
        user_id: UUID | None,
        product_id: UUID | None,
        content: str,
        rating: int | None,
    ) -> dict[str, Any]:
        query = f"""
            INSERT INTO feedbacks (user_id, product_id, content, rating)
            VALUES (%s, %s, %s, %s)
            RETURNING {FEEDBACK_COLUMNS};
        """
        async with conn.cursor() as cur:
            await cur.execute(query, (user_id, product_id, content, rating))
            row = await cur.fetchone()
            assert row is not None
            return row

    async def get_by_id(
        self, conn: AsyncConnection[dict[str, Any]], feedback_id: UUID
    ) -> dict[str, Any] | None:
        async with conn.cursor() as cur:
            await cur.execute(
                f"SELECT {FEEDBACK_COLUMNS} FROM feedbacks WHERE id = %s;",
                (feedback_id,),
            )
            return await cur.fetchone()

    async def list_feedbacks(
        self,
        conn: AsyncConnection[dict[str, Any]],
        *,
        product_id: UUID | None = None,
        user_id: UUID | None = None,
        rating: int | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[dict[str, Any]], int]:
        conditions: list[str] = []
        params: list[Any] = []

        if product_id is not None:
            conditions.append("product_id = %s")
            params.append(product_id)
        if user_id is not None:
            conditions.append("user_id = %s")
            params.append(user_id)
        if rating is not None:
            conditions.append("rating = %s")
            params.append(rating)

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""

        async with conn.cursor() as cur:
            await cur.execute(
                f"SELECT COUNT(*) AS total FROM feedbacks {where_clause};",
                params,
            )
            count_row = await cur.fetchone()
            total = int(count_row["total"]) if count_row else 0

            await cur.execute(
                f"""
                SELECT {FEEDBACK_COLUMNS}
                FROM feedbacks
                {where_clause}
                ORDER BY created_at DESC, id ASC
                LIMIT %s OFFSET %s;
                """,
                [*params, limit, offset],
            )
            rows = await cur.fetchall()
            return list(rows), total

    async def update(
        self,
        conn: AsyncConnection[dict[str, Any]],
        feedback_id: UUID,
        fields: dict[str, Any],
    ) -> dict[str, Any] | None:
        assignments: list[str] = []
        params: list[Any] = []

        for key, value in fields.items():
            if key not in ALLOWED_UPDATE_COLUMNS:
                continue
            assignments.append(f"{key} = %s")
            params.append(value)

        if not assignments:
            return await self.get_by_id(conn, feedback_id)

        assignments.append("updated_at = NOW()")
        params.append(feedback_id)

        query = f"""
            UPDATE feedbacks
            SET {', '.join(assignments)}
            WHERE id = %s
            RETURNING {FEEDBACK_COLUMNS};
        """
        async with conn.cursor() as cur:
            await cur.execute(query, params)
            return await cur.fetchone()

    async def delete(self, conn: AsyncConnection[dict[str, Any]], feedback_id: UUID) -> bool:
        async with conn.cursor() as cur:
            await cur.execute(
                "DELETE FROM feedbacks WHERE id = %s RETURNING id;", (feedback_id,)
            )
            deleted = await cur.fetchone()
            return deleted is not None
