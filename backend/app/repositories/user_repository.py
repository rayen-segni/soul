"""User database repository using parameterized Psycopg 3 SQL queries."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from psycopg import AsyncConnection
from psycopg.errors import UniqueViolation

from app.core.exceptions import ConflictError

USER_PUBLIC_COLUMNS = (
    "id, first_name, last_name, age, phone, home_address, role, "
    "is_active, token_version, created_at, updated_at"
)

USER_ALL_COLUMNS = f"{USER_PUBLIC_COLUMNS}, password_hash"

ALLOWED_UPDATE_COLUMNS = {
    "first_name",
    "last_name",
    "age",
    "phone",
    "home_address",
    "role",
    "password_hash",
    "is_active",
}


class UserRepository:
    """Data access layer for `users` table."""

    async def get_by_id(
        self, conn: AsyncConnection[dict[str, Any]], user_id: UUID
    ) -> dict[str, Any] | None:
        async with conn.cursor() as cur:
            await cur.execute(
                f"SELECT {USER_PUBLIC_COLUMNS} FROM users WHERE id = %s;",
                (user_id,),
            )
            return await cur.fetchone()

    async def get_by_phone_with_password(
        self, conn: AsyncConnection[dict[str, Any]], phone: str
    ) -> dict[str, Any] | None:
        async with conn.cursor() as cur:
            await cur.execute(
                f"SELECT {USER_ALL_COLUMNS} FROM users WHERE phone = %s;",
                (phone,),
            )
            return await cur.fetchone()

    async def create(
        self,
        conn: AsyncConnection[dict[str, Any]],
        *,
        first_name: str,
        last_name: str,
        age: int,
        phone: str,
        home_address: str,
        role: str,
        password_hash: str,
        is_active: bool = True,
    ) -> dict[str, Any]:
        query = f"""
            INSERT INTO users (
                first_name, last_name, age, phone, home_address,
                role, password_hash, is_active
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING {USER_PUBLIC_COLUMNS};
        """
        try:
            async with conn.cursor() as cur:
                await cur.execute(
                    query,
                    (
                        first_name,
                        last_name,
                        age,
                        phone,
                        home_address,
                        role,
                        password_hash,
                        is_active,
                    ),
                )
                row = await cur.fetchone()
                assert row is not None
                return row
        except UniqueViolation as exc:
            raise ConflictError("A user with this phone number already exists.") from exc

    async def list_users(
        self,
        conn: AsyncConnection[dict[str, Any]],
        *,
        role: str | None = None,
        is_active: bool | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[dict[str, Any]], int]:
        conditions: list[str] = []
        params: list[Any] = []

        if role is not None:
            conditions.append("role = %s")
            params.append(role)
        if is_active is not None:
            conditions.append("is_active = %s")
            params.append(is_active)

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""

        async with conn.cursor() as cur:
            await cur.execute(
                f"SELECT COUNT(*) AS total FROM users {where_clause};",
                params,
            )
            count_row = await cur.fetchone()
            total = int(count_row["total"]) if count_row else 0

            await cur.execute(
                f"""
                SELECT {USER_PUBLIC_COLUMNS}
                FROM users
                {where_clause}
                ORDER BY created_at DESC
                LIMIT %s OFFSET %s;
                """,
                [*params, limit, offset],
            )
            rows = await cur.fetchall()
            return list(rows), total

    async def update(
        self,
        conn: AsyncConnection[dict[str, Any]],
        user_id: UUID,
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
            return await self.get_by_id(conn, user_id)

        # Invalidate previously issued JWTs whenever role, active status, or password changes.
        if any(k in fields for k in ("role", "is_active", "password_hash")):
            assignments.append("token_version = token_version + 1")

        assignments.append("updated_at = NOW()")
        params.append(user_id)

        query = f"""
            UPDATE users
            SET {', '.join(assignments)}
            WHERE id = %s
            RETURNING {USER_PUBLIC_COLUMNS};
        """
        try:
            async with conn.cursor() as cur:
                await cur.execute(query, params)
                return await cur.fetchone()
        except UniqueViolation as exc:
            raise ConflictError("A user with this phone number already exists.") from exc

    async def delete(self, conn: AsyncConnection[dict[str, Any]], user_id: UUID) -> bool:
        async with conn.cursor() as cur:
            await cur.execute("DELETE FROM users WHERE id = %s RETURNING id;", (user_id,))
            deleted = await cur.fetchone()
            return deleted is not None
