"""Product catalog service handling CRUD, search, filtering, and visibility."""

from __future__ import annotations

import math
from decimal import Decimal
from pathlib import Path
from typing import Any
from uuid import UUID

from fastapi import UploadFile
from psycopg import AsyncConnection

from app.core.exceptions import BadRequestError, ForbiddenError, NotFoundError
from app.repositories.product_repository import ProductRepository
from app.schemas.common import PaginatedResponse, ProductOrderType, UserRole
from app.schemas.product import (
    ProductCreateRequest,
    ProductResponse,
    ProductSortField,
    ProductUpdateRequest,
    SortDirection,
)
from app.services.push_notification_service import PushNotificationService
from app.utils.picture_storage import delete_product_picture_file, save_product_picture


class ProductService:
    """Business logic for clothing products."""

    def __init__(
        self,
        product_repository: ProductRepository | None = None,
        push_notification_service: PushNotificationService | None = None,
    ) -> None:
        self.product_repo = product_repository or ProductRepository()
        self.push_service = push_notification_service or PushNotificationService()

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
                image_url=payload.image_url,
                is_active=payload.is_active,
                order_type=payload.order_type.value,
                is_customizable=payload.is_customizable,
                customization_opens_at=payload.customization_opens_at,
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
            hide_waitlist_price=not is_admin,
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
        product = await self.product_repo.get_by_id(
            conn,
            product_id,
            active_only=not is_admin,
            hide_waitlist_price=not is_admin,
        )
        if product is None:
            raise NotFoundError("Product not found")
        if not is_admin and product["order_type"] == "WAITLIST" and not product["is_customizable"]:
            raise NotFoundError("Product details are not open yet")
        return ProductResponse.model_validate(product)

    async def update_product(
        self,
        conn: AsyncConnection[dict[str, Any]],
        product_id: UUID,
        payload: ProductUpdateRequest,
        *,
        pictures_dir: Path | None = None,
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
            "order_type",
            "is_customizable",
        }
        clean_fields = {
            k: v for k, v in fields.items() if not (k in non_null_required and v is None)
        }
        if isinstance(clean_fields.get("order_type"), ProductOrderType):
            clean_fields["order_type"] = clean_fields["order_type"].value

        previous_image_url: str | None = None
        async with conn.transaction():
            existing = await self.product_repo.get_by_id_for_update(conn, product_id)
            if existing is None:
                raise NotFoundError("Product not found")

            effective_order_type = clean_fields.get("order_type", existing["order_type"])
            effective_customizable = clean_fields.get(
                "is_customizable", existing["is_customizable"]
            )
            effective_open_date = clean_fields.get(
                "customization_opens_at", existing["customization_opens_at"]
            )
            if not effective_customizable and effective_order_type != "WAITLIST":
                raise BadRequestError("Customization can only be disabled for waitlist products.")
            if not effective_customizable and effective_open_date is None:
                raise BadRequestError("An opening date is required when customization is disabled.")

            if "image_url" in clean_fields and pictures_dir is not None:
                previous_image_url = existing.get("image_url")
            updated = await self.product_repo.update(conn, product_id, clean_fields)
            if updated is None:
                raise NotFoundError("Product not found")

        if (
            pictures_dir is not None
            and "image_url" in clean_fields
            and previous_image_url
            and previous_image_url != updated.get("image_url")
        ):
            delete_product_picture_file(previous_image_url, pictures_dir)

        if existing["order_type"] == "WAITLIST" and updated["order_type"] in {"ORDER", "PRE_ORDER"}:
            await self.push_service.notify_waitlist_product_available(
                conn,
                product_id=product_id,
                product_name=updated["name"],
                order_type=updated["order_type"],
            )

        return ProductResponse.model_validate(updated)

    async def upload_product_picture(
        self,
        conn: AsyncConnection[dict[str, Any]],
        product_id: UUID,
        upload: UploadFile,
        *,
        pictures_dir: Path,
        max_size_bytes: int,
    ) -> ProductResponse:
        existing = await self.product_repo.get_by_id(conn, product_id, active_only=False)
        if existing is None:
            raise NotFoundError("Product not found")

        new_image_url = await save_product_picture(upload, pictures_dir, max_size_bytes)
        previous_image_url: str | None = None

        try:
            async with conn.transaction():
                current = await self.product_repo.get_by_id(conn, product_id, active_only=False)
                if current is None:
                    raise NotFoundError("Product not found")
                previous_image_url = current.get("image_url")
                updated = await self.product_repo.update(
                    conn, product_id, {"image_url": new_image_url}
                )
                if updated is None:
                    raise NotFoundError("Product not found")
        except Exception:
            delete_product_picture_file(new_image_url, pictures_dir)
            raise

        if previous_image_url and previous_image_url != new_image_url:
            delete_product_picture_file(previous_image_url, pictures_dir)

        return ProductResponse.model_validate(updated)

    async def delete_product_picture(
        self,
        conn: AsyncConnection[dict[str, Any]],
        product_id: UUID,
        *,
        pictures_dir: Path,
    ) -> ProductResponse:
        async with conn.transaction():
            existing = await self.product_repo.get_by_id(conn, product_id, active_only=False)
            if existing is None:
                raise NotFoundError("Product not found")
            previous_image_url = existing.get("image_url")
            updated = await self.product_repo.update(conn, product_id, {"image_url": None})
            if updated is None:
                raise NotFoundError("Product not found")

        if previous_image_url:
            delete_product_picture_file(previous_image_url, pictures_dir)

        return ProductResponse.model_validate(updated)

    async def delete_product(
        self,
        conn: AsyncConnection[dict[str, Any]],
        product_id: UUID,
        *,
        pictures_dir: Path | None = None,
    ) -> None:
        previous_image_url: str | None = None
        async with conn.transaction():
            if pictures_dir is not None:
                existing = await self.product_repo.get_by_id(conn, product_id, active_only=False)
                if existing is not None:
                    previous_image_url = existing.get("image_url")
            deleted = await self.product_repo.delete(conn, product_id)
            if not deleted:
                raise NotFoundError("Product not found")

        if pictures_dir is not None and previous_image_url:
            delete_product_picture_file(previous_image_url, pictures_dir)
