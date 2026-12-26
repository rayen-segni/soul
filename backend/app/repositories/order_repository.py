"""Order database repository using parameterized Psycopg 3 SQL queries."""

from __future__ import annotations

from decimal import Decimal
from typing import Any
from uuid import UUID

from psycopg import AsyncConnection

ORDER_COLUMNS = (
    "id, user_id, product_id, quantity, unit_price, total_price, "
    "selected_color, selected_size, customer_first_name, customer_last_name, "
    "customer_age, customer_phone, "
    "COALESCE(delivery_number, customer_phone) AS delivery_number, "
    "delivery_address, status, created_at, updated_at"
)

ALLOWED_UPDATE_COLUMNS = {
    "status",
    "delivery_address",
    "selected_color",
    "selected_size",
}


class OrderRepository:
    """Data access layer for `orders` table."""

    async def create(
        self,
        conn: AsyncConnection[dict[str, Any]],
        *,
        user_id: UUID | None,
        product_id: UUID,
        quantity: int,
        unit_price: Decimal,
        total_price: Decimal,
        selected_color: str | None,
        selected_size: str | None,
        customer_first_name: str,
        customer_last_name: str,
        customer_age: int,
        customer_phone: str,
        delivery_number: str | None,
        delivery_address: str,
        status: str = "PENDING",
    ) -> dict[str, Any]:
        query = f"""
            INSERT INTO orders (
                user_id, product_id, quantity, unit_price, total_price,
                selected_color, selected_size, customer_first_name, customer_last_name,
                customer_age, customer_phone, delivery_number, delivery_address, status
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING {ORDER_COLUMNS};
        """
        async with conn.cursor() as cur:
            await cur.execute(
                query,
                (
                    user_id,
                    product_id,
                    quantity,
                    unit_price,
                    total_price,
                    selected_color,
                    selected_size,
                    customer_first_name,
                    customer_last_name,
                    customer_age,
                    customer_phone,
                    delivery_number,
                    delivery_address,
                    status,
                ),
            )
            row = await cur.fetchone()
            assert row is not None
            return row

    async def get_by_id(
        self,
        conn: AsyncConnection[dict[str, Any]],
        order_id: UUID,
        *,
        owner_user_id: UUID | None = None,
    ) -> dict[str, Any] | None:
        if owner_user_id is not None:
            query = f"SELECT {ORDER_COLUMNS} FROM orders WHERE id = %s AND user_id = %s;"
            params: tuple[Any, ...] = (order_id, owner_user_id)
        else:
            query = f"SELECT {ORDER_COLUMNS} FROM orders WHERE id = %s;"
            params = (order_id,)

        async with conn.cursor() as cur:
            await cur.execute(query, params)
            return await cur.fetchone()

    async def get_by_id_for_update(
        self, conn: AsyncConnection[dict[str, Any]], order_id: UUID
    ) -> dict[str, Any] | None:
        async with conn.cursor() as cur:
            await cur.execute(
                f"SELECT {ORDER_COLUMNS} FROM orders WHERE id = %s FOR UPDATE;",
                (order_id,),
            )
            return await cur.fetchone()

    async def list_orders(
        self,
        conn: AsyncConnection[dict[str, Any]],
        *,
        user_id: UUID | None = None,
        status: str | None = None,
        product_id: UUID | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[dict[str, Any]], int]:
        conditions: list[str] = []
        params: list[Any] = []

        if user_id is not None:
            conditions.append("user_id = %s")
            params.append(user_id)
        if status is not None:
            conditions.append("status = %s")
            params.append(status)
        if product_id is not None:
            conditions.append("product_id = %s")
            params.append(product_id)

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""

        async with conn.cursor() as cur:
            await cur.execute(
                f"SELECT COUNT(*) AS total FROM orders {where_clause};",
                params,
            )
            count_row = await cur.fetchone()
            total = int(count_row["total"]) if count_row else 0

            await cur.execute(
                f"""
                SELECT {ORDER_COLUMNS}
                FROM orders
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
        order_id: UUID,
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
            return await self.get_by_id(conn, order_id)

        assignments.append("updated_at = NOW()")
        params.append(order_id)

        query = f"""
            UPDATE orders
            SET {', '.join(assignments)}
            WHERE id = %s
            RETURNING {ORDER_COLUMNS};
        """
        async with conn.cursor() as cur:
            await cur.execute(query, params)
            return await cur.fetchone()

    async def delete(
        self, conn: AsyncConnection[dict[str, Any]], order_id: UUID
    ) -> dict[str, Any] | None:
        async with conn.cursor() as cur:
            await cur.execute(
                f"DELETE FROM orders WHERE id = %s RETURNING {ORDER_COLUMNS};",
                (order_id,),
            )
            return await cur.fetchone()
