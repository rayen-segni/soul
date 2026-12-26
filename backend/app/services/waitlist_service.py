"""Waitlist signup and administration business logic."""

from __future__ import annotations

import logging
import math
from typing import Any
from uuid import UUID

from psycopg import AsyncConnection
from psycopg import Error as PsycopgError

from app.core.exceptions import BadRequestError, NotFoundError
from app.repositories.product_repository import ProductRepository
from app.repositories.waitlist_repository import WaitlistRepository
from app.schemas.common import PaginatedResponse
from app.schemas.waitlist import WaitlistEntryCreateRequest, WaitlistEntryResponse
from app.services.product_options import match_available_option
from app.services.push_notification_service import PushNotificationService

logger = logging.getLogger(__name__)


class WaitlistService:
    """Handle waitlist signups without reserving product inventory."""

    def __init__(
        self,
        waitlist_repository: WaitlistRepository | None = None,
        product_repository: ProductRepository | None = None,
        push_notification_service: PushNotificationService | None = None,
    ) -> None:
        self.waitlist_repo = waitlist_repository or WaitlistRepository()
        self.product_repo = product_repository or ProductRepository()
        self.push_service = push_notification_service or PushNotificationService()

    async def create_entry(
        self,
        conn: AsyncConnection[dict[str, Any]],
        payload: WaitlistEntryCreateRequest,
        current_user: dict[str, Any] | None,
    ) -> WaitlistEntryResponse:
        async with conn.transaction():
            product = await self.product_repo.get_by_id_for_update(conn, payload.product_id)
            if product is None or not product["is_active"]:
                raise NotFoundError("Product not found")
            if product["order_type"] != "WAITLIST":
                raise BadRequestError("This product is not accepting waitlist entries.")

            selected_color = match_available_option(
                payload.selected_color, list(product["available_colors"]), "color"
            )
            selected_size = match_available_option(
                payload.selected_size, list(product["available_sizes"]), "size"
            )
            saved_phone = current_user["phone"] if current_user else payload.phone
            delivery_number = (
                payload.phone if current_user and payload.phone != saved_phone else None
            )
            row = await self.waitlist_repo.create(
                conn,
                product_id=payload.product_id,
                user_id=current_user["id"] if current_user else None,
                first_name=payload.first_name,
                last_name=payload.last_name,
                phone=saved_phone,
                delivery_number=delivery_number,
                selected_color=selected_color,
                selected_size=selected_size,
            )
            if payload.push_subscription is not None:
                try:
                    async with conn.transaction():
                        await self.push_service.register_subscription(
                            conn,
                            payload.push_subscription,
                            user_id=current_user["id"] if current_user else None,
                            phone=delivery_number or saved_phone,
                        )
                except PsycopgError as exc:
                    logger.error(
                        "Could not save waitlist browser subscription: %s",
                        type(exc).__name__,
                    )

        row["product_name"] = product["name"]
        row["product_reference"] = product["reference"]
        await self.push_service.notify_admins(
            conn,
            title="New waitlist signup",
            body=f"Someone joined the waitlist for {product['name']}.",
        )
        return WaitlistEntryResponse.model_validate(row)

    async def list_entries(
        self,
        conn: AsyncConnection[dict[str, Any]],
        *,
        page: int,
        page_size: int,
        product_id: UUID | None = None,
    ) -> PaginatedResponse[WaitlistEntryResponse]:
        rows, total = await self.waitlist_repo.list_entries(
            conn,
            product_id=product_id,
            limit=page_size,
            offset=(page - 1) * page_size,
        )
        return PaginatedResponse(
            items=[WaitlistEntryResponse.model_validate(row) for row in rows],
            total=total,
            page=page,
            page_size=page_size,
            pages=math.ceil(total / page_size) if total else 0,
        )
