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
from app.utils.picture_storage import (
    PRODUCT_IMAGE_ANGLES,
    delete_product_picture_directory,
    delete_product_picture_file,
    save_product_image,
    save_product_picture,
)


class ProductService:
    """Business logic for clothing products."""

    def __init__(self, product_repository: ProductRepository | None = None) -> None:
        self.product_repo = product_repository or ProductRepository()

    async def _serialize_product(
        self,
        conn: AsyncConnection[dict[str, Any]],
        row: dict[str, Any],
        *,
        images: list[dict[str, Any]] | None = None,
    ) -> ProductResponse:
        if images is None:
            images = (await self.product_repo.list_images(conn, [row["id"]])).get(
                row["id"], []
            )
        if row.get("image_url") and not any(image["angle"] == "front" for image in images):
            images = [{"angle": "front", "url": row["image_url"]}, *images]
        return ProductResponse.model_validate({**row, "images": images})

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
        return await self._serialize_product(conn, product)

    async def save_product_with_images(
        self,
        conn: AsyncConnection[dict[str, Any]],
        payload: ProductCreateRequest | ProductUpdateRequest,
        *,
        product_id: UUID | None,
        uploads: dict[str, UploadFile],
        removed_angles: list[str],
        pictures_dir: Path,
        max_size_bytes: int,
    ) -> ProductResponse:
        """Save product fields and angle images as one validated admin operation."""
        if len(uploads) > 6 or len(set(uploads)) != len(uploads):
            raise BadRequestError("A product can have at most six unique image angles.")
        if any(angle not in PRODUCT_IMAGE_ANGLES for angle in uploads):
            raise BadRequestError("One or more product image angles are invalid.")
        if len(removed_angles) != len(set(removed_angles)) or any(
            angle not in PRODUCT_IMAGE_ANGLES for angle in removed_angles
        ):
            raise BadRequestError("One or more removed product image angles are invalid.")
        if set(uploads).intersection(removed_angles):
            raise BadRequestError("An image angle cannot be replaced and removed together.")

        creating = product_id is None
        if creating and removed_angles:
            raise BadRequestError("Images cannot be removed while creating a product.")
        if creating and not isinstance(payload, ProductCreateRequest):
            raise BadRequestError("Product creation data is invalid.")
        if not creating and not isinstance(payload, ProductUpdateRequest):
            raise BadRequestError("Product update data is invalid.")

        newly_saved_urls: list[str] = []
        cleanup_after_commit: set[str] = set()
        cleanup_product_id: UUID | None = None
        saved_product: dict[str, Any] | None = None
        saved_images: list[dict[str, Any]] = []
        try:
            async with conn.transaction():
                if creating:
                    assert isinstance(payload, ProductCreateRequest)
                    product = await self.product_repo.create(
                        conn,
                        reference=payload.reference,
                        name=payload.name,
                        unit_price=payload.unit_price,
                        quantity=payload.quantity,
                        available_colors=payload.available_colors,
                        available_sizes=payload.available_sizes,
                        description=payload.description,
                        image_url=None,
                        is_active=payload.is_active,
                        order_type=payload.order_type.value,
                        is_customizable=payload.is_customizable,
                        customization_opens_at=payload.customization_opens_at,
                    )
                    current_images: dict[str, str] = {}
                    fields: dict[str, Any] = {}
                else:
                    assert product_id is not None
                    assert isinstance(payload, ProductUpdateRequest)
                    product = await self.product_repo.get_by_id_for_update(conn, product_id)
                    if product is None:
                        raise NotFoundError("Product not found")
                    stored_images = (
                        await self.product_repo.list_images(conn, [product_id])
                    ).get(product_id, [])
                    current_images = {
                        image["angle"]: image["url"] for image in stored_images
                    }
                    if product.get("image_url") and "front" not in current_images:
                        current_images["front"] = product["image_url"]
                    fields = payload.model_dump(exclude_unset=True)
                    fields.pop("image_url", None)
                    if isinstance(fields.get("order_type"), ProductOrderType):
                        fields["order_type"] = fields["order_type"].value

                    effective_order_type = fields.get("order_type", product["order_type"])
                    effective_customizable = fields.get(
                        "is_customizable", product["is_customizable"]
                    )
                    effective_open_date = fields.get(
                        "customization_opens_at", product["customization_opens_at"]
                    )
                    if not effective_customizable and effective_order_type != "WAITLIST":
                        raise BadRequestError(
                            "Customization can only be disabled for waitlist products."
                        )
                    if not effective_customizable and effective_open_date is None:
                        raise BadRequestError(
                            "An opening date is required when customization is disabled."
                        )

                desired_images = {
                    angle: url
                    for angle, url in current_images.items()
                    if angle not in removed_angles
                }
                for angle in uploads:
                    desired_images[angle] = ""
                if not {"front", "back"}.issubset(desired_images):
                    raise BadRequestError(
                        "Front and Back images are required before saving a product.",
                        code="required_product_images",
                    )
                if len(desired_images) > 6:
                    raise BadRequestError(
                        "A product can have at most six images.",
                        code="too_many_product_images",
                    )

                active_product_id = product["id"]
                if creating:
                    cleanup_product_id = active_product_id
                for angle, upload in uploads.items():
                    image_url = await save_product_image(
                        upload,
                        pictures_dir,
                        active_product_id,
                        angle,
                        max_size_bytes,
                    )
                    newly_saved_urls.append(image_url)
                    desired_images[angle] = image_url

                cleanup_after_commit.update(
                    url
                    for angle, url in current_images.items()
                    if desired_images.get(angle) != url
                )

                if creating:
                    saved_product = await self.product_repo.update(
                        conn,
                        active_product_id,
                        {"image_url": desired_images["front"]},
                    )
                else:
                    fields["image_url"] = desired_images["front"]
                    saved_product = await self.product_repo.update(
                        conn, active_product_id, fields
                    )
                if saved_product is None:
                    raise NotFoundError("Product not found")

                await self.product_repo.delete_images(
                    conn, active_product_id, list(PRODUCT_IMAGE_ANGLES)
                )
                for angle, url in desired_images.items():
                    if angle == "front":
                        continue
                    await self.product_repo.upsert_image(
                        conn,
                        active_product_id,
                        angle=angle,
                        url=url,
                    )
                saved_images = [
                    {"angle": angle, "url": desired_images[angle]}
                    for angle in PRODUCT_IMAGE_ANGLES
                    if angle in desired_images
                ]
        except Exception:
            for image_url in newly_saved_urls:
                delete_product_picture_file(image_url, pictures_dir)
            if cleanup_product_id is not None:
                delete_product_picture_directory(cleanup_product_id, pictures_dir)
            raise

        for image_url in cleanup_after_commit:
            delete_product_picture_file(image_url, pictures_dir)
        assert saved_product is not None
        return await self._serialize_product(conn, saved_product, images=saved_images)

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
        images_by_product = await self.product_repo.list_images(
            conn, [row["id"] for row in rows]
        )
        return PaginatedResponse(
            items=[
                await self._serialize_product(
                    conn,
                    row,
                    images=images_by_product.get(row["id"], []),
                )
                for row in rows
            ],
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
        return await self._serialize_product(conn, product)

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
            if "image_url" in clean_fields:
                await self.product_repo.delete_images(conn, product_id, ["front"])

        if (
            pictures_dir is not None
            and "image_url" in clean_fields
            and previous_image_url
            and previous_image_url != updated.get("image_url")
        ):
            delete_product_picture_file(previous_image_url, pictures_dir)

        return await self._serialize_product(conn, updated)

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
                await self.product_repo.delete_images(conn, product_id, ["front"])
        except Exception:
            delete_product_picture_file(new_image_url, pictures_dir)
            raise

        if previous_image_url and previous_image_url != new_image_url:
            delete_product_picture_file(previous_image_url, pictures_dir)

        return await self._serialize_product(conn, updated)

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
            await self.product_repo.delete_images(conn, product_id, ["front"])

        if previous_image_url:
            delete_product_picture_file(previous_image_url, pictures_dir)

        return await self._serialize_product(conn, updated)

    async def delete_product(
        self,
        conn: AsyncConnection[dict[str, Any]],
        product_id: UUID,
        *,
        pictures_dir: Path | None = None,
    ) -> None:
        previous_image_url: str | None = None
        image_urls: set[str] = set()
        async with conn.transaction():
            if pictures_dir is not None:
                existing = await self.product_repo.get_by_id(conn, product_id, active_only=False)
                if existing is not None:
                    previous_image_url = existing.get("image_url")
                    stored_images = await self.product_repo.list_images(conn, [product_id])
                    image_urls.update(
                        image["url"] for image in stored_images.get(product_id, [])
                    )
            deleted = await self.product_repo.delete(conn, product_id)
            if not deleted:
                raise NotFoundError("Product not found")

        if pictures_dir is not None:
            if previous_image_url:
                image_urls.add(previous_image_url)
            for image_url in image_urls:
                delete_product_picture_file(image_url, pictures_dir)
            delete_product_picture_directory(product_id, pictures_dir)
