"""Product catalog service handling CRUD, search, filtering, and visibility."""

from __future__ import annotations

import math
from decimal import Decimal
from typing import Any
from uuid import UUID

from psycopg import AsyncConnection

from app.core.exceptions import BadRequestError, ForbiddenError, NotFoundError
from app.repositories.product_repository import ProductRepository
from app.schemas.common import PaginatedResponse, UserRole
from app.schemas.product import (
    ProductCreateRequest,
    ProductResponse,
    ProductSortField,
    ProductUpdateRequest,
    SortDirection,
)


class ProductService:
    """Business logic for clothing products."""

    def __init__(self, product_repository: ProductRepository | None = None) -> None:
        self.product_repo = product_repository or ProductRepository()

    async def create_product(
        self, conn: AsyncConnection[dict[str, Any]], payload: ProductCreateRequest
    ) -> ProductResponse:
        async with conn.transaction():
            product = await self.product_repo.create(
                conn,
                reference=payload.reference,
                name=payload.name,
                unit_price=payload.unit_price,
                quantity=payload.quantity,
                available_colors=payload.available_colors,
                available_sizes=payload.available_sizes,
                description=payload.description,
                is_active=payload.is_active,
            )
        return ProductResponse.model_validate(product)

    async def list_products(
        self,
        conn: AsyncConnection[dict[str, Any]],
        *,
        current_user: dict[str, Any] | None,
        search: str | None = None,
        reference: str | None = None,
        min_price: Decimal | None = None,
        max_price: Decimal | None = None,
        color: str | None = None,
        size: str | None = None,
        include_inactive: bool = False,
        sort_by: ProductSortField = "created_at",
        sort_order: SortDirection = "desc",
        page: int = 1,
        page_size: int = 20,
    ) -> PaginatedResponse[ProductResponse]:
        is_admin = current_user is not None and current_user["role"] == UserRole.ADMIN.value
        if include_inactive and not is_admin:
            raise ForbiddenError("Only administrators can list inactive products")

        if min_price is not None and max_price is not None and min_price > max_price:
            raise BadRequestError("min_price cannot be greater than max_price")

        offset = (page - 1) * page_size
        rows, total = await self.product_repo.list_products(
            conn,
            search=search,
            reference=reference,
            min_price=min_price,
            max_price=max_price,
            color=color,
            size=size,
            include_inactive=include_inactive,
            sort_by=sort_by,
            sort_order=sort_order,
            limit=page_size,
            offset=offset,
        )
        pages = math.ceil(total / page_size) if total > 0 else 0
        return PaginatedResponse(
            items=[ProductResponse.model_validate(row) for row in rows],
            total=total,
            page=page,
            page_size=page_size,
            pages=pages,
        )

    async def get_product(
        self,
        conn: AsyncConnection[dict[str, Any]],
        product_id: UUID,
        *,
        current_user: dict[str, Any] | None,
    ) -> ProductResponse:
        is_admin = current_user is not None and current_user["role"] == UserRole.ADMIN.value
        product = await self.product_repo.get_by_id(conn, product_id, active_only=not is_admin)
        if product is None:
            raise NotFoundError("Product not found")
        return ProductResponse.model_validate(product)

    async def update_product(
        self,
        conn: AsyncConnection[dict[str, Any]],
        product_id: UUID,
        payload: ProductUpdateRequest,
    ) -> ProductResponse:
        fields = payload.model_dump(exclude_unset=True)
        non_null_required = {
            "reference",
            "name",
            "unit_price",
            "quantity",
            "available_colors",
            "available_sizes",
            "is_active",
        }
        clean_fields = {
            k: v
            for k, v in fields.items()
            if not (k in non_null_required and v is None)
        }

        async with conn.transaction():
            updated = await self.product_repo.update(conn, product_id, clean_fields)
            if updated is None:
                raise NotFoundError("Product not found")
        return ProductResponse.model_validate(updated)

    async def delete_product(
        self, conn: AsyncConnection[dict[str, Any]], product_id: UUID
    ) -> None:
        async with conn.transaction():
            deleted = await self.product_repo.delete(conn, product_id)
            if not deleted:
                raise NotFoundError("Product not found")
