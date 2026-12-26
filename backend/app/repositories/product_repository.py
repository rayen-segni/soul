"""Product database repository using parameterized Psycopg 3 SQL queries."""

from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Any
from uuid import UUID

from psycopg import AsyncConnection
from psycopg.errors import ForeignKeyViolation, UniqueViolation
from psycopg.types.json import Jsonb

from app.core.exceptions import ConflictError

PRODUCT_COLUMNS = (
    "id, reference, name, unit_price, quantity, available_colors, "
    "available_sizes, description, image_url, is_active, order_type, is_customizable, "
    "customization_opens_at, created_at, updated_at"
)
PUBLIC_PRODUCT_COLUMNS = PRODUCT_COLUMNS.replace(
    "unit_price,",
    "CASE WHEN order_type = 'WAITLIST' THEN NULL ELSE unit_price END AS unit_price,",
).replace(
    "quantity,",
    "CASE WHEN order_type = 'WAITLIST' THEN 0 ELSE quantity END AS quantity,",
).replace(
    "available_colors,",
    "CASE WHEN order_type = 'WAITLIST' AND NOT is_customizable "
    "THEN '[]'::jsonb ELSE available_colors END AS available_colors,",
).replace(
    "available_sizes,",
    "CASE WHEN order_type = 'WAITLIST' AND NOT is_customizable "
    "THEN '[]'::jsonb ELSE available_sizes END AS available_sizes,",
).replace(
    "description,",
    "CASE WHEN order_type = 'WAITLIST' AND NOT is_customizable "
    "THEN NULL ELSE description END AS description,",
)

ALLOWED_UPDATE_COLUMNS = {
    "reference",
    "name",
    "unit_price",
    "quantity",
    "available_colors",
    "available_sizes",
    "description",
    "image_url",
    "is_active",
    "order_type",
    "is_customizable",
    "customization_opens_at",
}

SORT_COLUMN_MAP = {
    "created_at": "created_at",
    "unit_price": "unit_price",
    "name": "name",
    "quantity": "quantity",
}

SORT_DIRECTION_MAP = {
    "asc": "ASC",
    "desc": "DESC",
}


class ProductRepository:
    """Data access layer for `products` table."""

    async def list_images(
        self,
        conn: AsyncConnection[dict[str, Any]],
        product_ids: list[UUID],
    ) -> dict[UUID, list[dict[str, Any]]]:
        if not product_ids:
            return {}
        async with conn.cursor() as cur:
            await cur.execute(
                """
                SELECT product_id, angle, url
                FROM product_images
                WHERE product_id = ANY(%s)
                ORDER BY CASE angle
                    WHEN 'front' THEN 0
                    WHEN 'back' THEN 1
                    WHEN 'left' THEN 2
                    WHEN 'right' THEN 3
                    WHEN 'detail' THEN 4
                    ELSE 5
                END;
                """,
                (product_ids,),
            )
            rows = await cur.fetchall()
        images_by_product: dict[UUID, list[dict[str, Any]]] = {}
        for row in rows:
            images_by_product.setdefault(row["product_id"], []).append(
                {"angle": row["angle"], "url": row["url"]}
            )
        return images_by_product

    async def upsert_image(
        self,
        conn: AsyncConnection[dict[str, Any]],
        product_id: UUID,
        *,
        angle: str,
        url: str,
    ) -> None:
        async with conn.cursor() as cur:
            await cur.execute(
                """
                INSERT INTO product_images (product_id, angle, url)
                VALUES (%s, %s, %s)
                ON CONFLICT (product_id, angle)
                DO UPDATE SET url = EXCLUDED.url;
                """,
                (product_id, angle, url),
            )

    async def delete_images(
        self,
        conn: AsyncConnection[dict[str, Any]],
        product_id: UUID,
        angles: list[str],
    ) -> None:
        if not angles:
            return
        async with conn.cursor() as cur:
            await cur.execute(
                "DELETE FROM product_images WHERE product_id = %s AND angle = ANY(%s);",
                (product_id, angles),
            )

    async def get_by_id(
        self,
        conn: AsyncConnection[dict[str, Any]],
        product_id: UUID,
        *,
        active_only: bool = False,
        hide_waitlist_price: bool = False,
    ) -> dict[str, Any] | None:
        columns = PUBLIC_PRODUCT_COLUMNS if hide_waitlist_price else PRODUCT_COLUMNS
        query = f"SELECT {columns} FROM products WHERE id = %s"
        if active_only:
            query += " AND is_active = TRUE"
        query += ";"

        async with conn.cursor() as cur:
            await cur.execute(query, (product_id,))
            return await cur.fetchone()

    async def get_by_id_for_update(
        self, conn: AsyncConnection[dict[str, Any]], product_id: UUID
    ) -> dict[str, Any] | None:
        async with conn.cursor() as cur:
            await cur.execute(
                f"SELECT {PRODUCT_COLUMNS} FROM products WHERE id = %s FOR UPDATE;",
                (product_id,),
            )
            return await cur.fetchone()

    async def create(
        self,
        conn: AsyncConnection[dict[str, Any]],
        *,
        reference: str,
        name: str,
        unit_price: Decimal,
        quantity: int,
        available_colors: list[str],
        available_sizes: list[str],
        description: str | None,
        image_url: str | None = None,
        is_active: bool = True,
        order_type: str = "PRE_ORDER",
        is_customizable: bool = True,
        customization_opens_at: date | None = None,
    ) -> dict[str, Any]:
        query = f"""
            INSERT INTO products (
                reference, name, unit_price, quantity, available_colors,
                available_sizes, description, image_url, is_active, order_type,
                is_customizable, customization_opens_at
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING {PRODUCT_COLUMNS};
        """
        try:
            async with conn.cursor() as cur:
                await cur.execute(
                    query,
                    (
                        reference,
                        name,
                        unit_price,
                        quantity,
                        Jsonb(available_colors),
                        Jsonb(available_sizes),
                        description,
                        image_url,
                        is_active,
                        order_type,
                        is_customizable,
                        customization_opens_at,
                    ),
                )
                row = await cur.fetchone()
                assert row is not None
                return row
        except UniqueViolation as exc:
            raise ConflictError(f"Product with reference '{reference}' already exists.") from exc

    async def list_products(
        self,
        conn: AsyncConnection[dict[str, Any]],
        *,
        search: str | None = None,
        reference: str | None = None,
        min_price: Decimal | None = None,
        max_price: Decimal | None = None,
        color: str | None = None,
        size: str | None = None,
        include_inactive: bool = False,
        hide_waitlist_price: bool = False,
        sort_by: str = "created_at",
        sort_order: str = "desc",
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[dict[str, Any]], int]:
        conditions: list[str] = []
        params: list[Any] = []

        if not include_inactive:
            conditions.append("is_active = TRUE")

        if search:
            pattern = f"%{search.strip()}%"
            description_condition = "COALESCE(description, '') ILIKE %s"
            if hide_waitlist_price:
                description_condition = (
                    "(order_type != 'WAITLIST' OR is_customizable) "
                    "AND COALESCE(description, '') ILIKE %s"
                )
            conditions.append(
                "(name ILIKE %s OR reference ILIKE %s OR "
                f"({description_condition}))"
            )
            params.extend([pattern, pattern, pattern])

        if hide_waitlist_price and (min_price is not None or max_price is not None):
            conditions.append("order_type != 'WAITLIST'")

        if reference:
            conditions.append("LOWER(reference) = LOWER(%s)")
            params.append(reference.strip())

        if min_price is not None:
            conditions.append("unit_price >= %s")
            params.append(min_price)

        if max_price is not None:
            conditions.append("unit_price <= %s")
            params.append(max_price)

        option_visibility = (
            " AND (order_type != 'WAITLIST' OR is_customizable)"
            if hide_waitlist_price
            else ""
        )
        if color:
            conditions.append(
                "EXISTS ("
                "SELECT 1 FROM jsonb_array_elements_text(available_colors) AS c "
                "WHERE LOWER(c) = LOWER(%s)"
                f"){option_visibility}"
            )
            params.append(color.strip())

        if size:
            conditions.append(
                "EXISTS ("
                "SELECT 1 FROM jsonb_array_elements_text(available_sizes) AS s "
                "WHERE LOWER(s) = LOWER(%s)"
                f"){option_visibility}"
            )
            params.append(size.strip())

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
        if hide_waitlist_price and sort_by == "unit_price":
            order_col = "created_at"
        elif hide_waitlist_price and sort_by == "quantity":
            order_col = "CASE WHEN order_type = 'WAITLIST' THEN 0 ELSE quantity END"
        else:
            order_col = SORT_COLUMN_MAP.get(sort_by, "created_at")
        order_dir = SORT_DIRECTION_MAP.get(sort_order, "DESC")

        async with conn.cursor() as cur:
            await cur.execute(
                f"SELECT COUNT(*) AS total FROM products {where_clause};",
                params,
            )
            count_row = await cur.fetchone()
            total = int(count_row["total"]) if count_row else 0

            await cur.execute(
                f"""
                SELECT {PUBLIC_PRODUCT_COLUMNS if hide_waitlist_price else PRODUCT_COLUMNS}
                FROM products
                {where_clause}
                ORDER BY {order_col} {order_dir}, id ASC
                LIMIT %s OFFSET %s;
                """,
                [*params, limit, offset],
            )
            rows = await cur.fetchall()
            return list(rows), total

    async def update(
        self,
        conn: AsyncConnection[dict[str, Any]],
        product_id: UUID,
        fields: dict[str, Any],
    ) -> dict[str, Any] | None:
        assignments: list[str] = []
        params: list[Any] = []

        for key, value in fields.items():
            if key not in ALLOWED_UPDATE_COLUMNS:
                continue
            assignments.append(f"{key} = %s")
            if key in ("available_colors", "available_sizes"):
                params.append(Jsonb(value))
            else:
                params.append(value)

        if not assignments:
            return await self.get_by_id(conn, product_id)

        assignments.append("updated_at = NOW()")
        params.append(product_id)

        query = f"""
            UPDATE products
            SET {', '.join(assignments)}
            WHERE id = %s
            RETURNING {PRODUCT_COLUMNS};
        """
        try:
            async with conn.cursor() as cur:
                await cur.execute(query, params)
                return await cur.fetchone()
        except UniqueViolation as exc:
            raise ConflictError("A product with this reference already exists.") from exc

    async def deduct_quantity(
        self, conn: AsyncConnection[dict[str, Any]], product_id: UUID, amount: int
    ) -> dict[str, Any] | None:
        async with conn.cursor() as cur:
            await cur.execute(
                f"""
                UPDATE products
                SET quantity = quantity - %s, updated_at = NOW()
                WHERE id = %s AND quantity >= %s
                RETURNING {PRODUCT_COLUMNS};
                """,
                (amount, product_id, amount),
            )
            return await cur.fetchone()

    async def restore_quantity(
        self, conn: AsyncConnection[dict[str, Any]], product_id: UUID, amount: int
    ) -> dict[str, Any] | None:
        async with conn.cursor() as cur:
            await cur.execute(
                f"""
                UPDATE products
                SET quantity = quantity + %s, updated_at = NOW()
                WHERE id = %s
                RETURNING {PRODUCT_COLUMNS};
                """,
                (amount, product_id),
            )
            return await cur.fetchone()

    async def delete(self, conn: AsyncConnection[dict[str, Any]], product_id: UUID) -> bool:
        try:
            async with conn.cursor() as cur:
                await cur.execute(
                    "DELETE FROM products WHERE id = %s RETURNING id;", (product_id,)
                )
                deleted = await cur.fetchone()
                return deleted is not None
        except ForeignKeyViolation as exc:
            raise ConflictError(
                "Cannot delete product with existing orders; deactivate it instead."
            ) from exc
