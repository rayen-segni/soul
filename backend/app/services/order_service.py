"""Preorder service sharing unified validation, pricing, locking, and stock logic."""

from __future__ import annotations

import math
from dataclasses import dataclass
from decimal import Decimal
from typing import Any
from uuid import UUID

from psycopg import AsyncConnection

from app.core.exceptions import BadRequestError, NotFoundError
from app.repositories.order_repository import OrderRepository
from app.repositories.product_repository import ProductRepository
from app.schemas.common import OrderStatus, PaginatedResponse, UserRole
from app.schemas.order import (
    AuthenticatedOrderCreateRequest,
    GuestOrderCreateRequest,
    OrderResponse,
    OrderUpdateRequest,
)
from app.services.product_options import match_available_option
from app.services.push_notification_service import PushNotificationService


@dataclass(frozen=True)
class _CustomerSnapshot:
    user_id: UUID | None
    first_name: str
    last_name: str
    age: int
    phone: str
    delivery_number: str | None
    delivery_address: str


class OrderService:
    """Business logic for authenticated and guest preorders."""

    def __init__(
        self,
        order_repository: OrderRepository | None = None,
        product_repository: ProductRepository | None = None,
        push_notification_service: PushNotificationService | None = None,
    ) -> None:
        self.order_repo = order_repository or OrderRepository()
        self.product_repo = product_repository or ProductRepository()
        self.push_service = push_notification_service or PushNotificationService()

    async def create_authenticated_order(
        self,
        conn: AsyncConnection[dict[str, Any]],
        payload: AuthenticatedOrderCreateRequest,
        current_user: dict[str, Any],
    ) -> OrderResponse:
        """Create a preorder using customer identity snapshot from the authenticated user."""
        snapshot = _CustomerSnapshot(
            user_id=current_user["id"],
            first_name=current_user["first_name"],
            last_name=current_user["last_name"],
            age=int(current_user["age"]),
            phone=current_user["phone"],
            delivery_number=(
                payload.delivery_number
                if payload.delivery_number is not None
                and payload.delivery_number != current_user["phone"]
                else None
            ),
            delivery_address=payload.delivery_address,
        )
        return await self._create_order_core(
            conn=conn,
            product_id=payload.product_id,
            quantity=payload.quantity,
            selected_color=payload.selected_color,
            selected_size=payload.selected_size,
            customer=snapshot,
        )

    async def create_guest_order(
        self,
        conn: AsyncConnection[dict[str, Any]],
        payload: GuestOrderCreateRequest,
    ) -> OrderResponse:
        """Create an anonymous preorder (`user_id = NULL`) using submitted guest details."""
        snapshot = _CustomerSnapshot(
            user_id=None,
            first_name=payload.customer.first_name,
            last_name=payload.customer.last_name,
            age=payload.customer.age,
            phone=payload.customer.phone,
            delivery_number=None,
            delivery_address=payload.customer.delivery_address,
        )
        return await self._create_order_core(
            conn=conn,
            product_id=payload.product_id,
            quantity=payload.quantity,
            selected_color=payload.selected_color,
            selected_size=payload.selected_size,
            customer=snapshot,
        )

    async def _create_order_core(
        self,
        *,
        conn: AsyncConnection[dict[str, Any]],
        product_id: UUID,
        quantity: int,
        selected_color: str | None,
        selected_size: str | None,
        customer: _CustomerSnapshot,
    ) -> OrderResponse:
        """Unified transactional order creation with row locking and server-side pricing."""
        async with conn.transaction():
            product = await self.product_repo.get_by_id_for_update(conn, product_id)
            if product is None:
                raise NotFoundError("Product not found")
            if not product["is_active"]:
                raise BadRequestError("Product is not active and cannot be ordered")
            if product["order_type"] == "WAITLIST":
                raise BadRequestError("This product is accepting waitlist entries, not orders.")

            canonical_color = match_available_option(
                selected_color, list(product["available_colors"]), "color"
            )
            canonical_size = match_available_option(
                selected_size, list(product["available_sizes"]), "size"
            )

            available_qty = int(product["quantity"])
            if available_qty < quantity:
                raise BadRequestError(
                    "Insufficient product quantity available "
                    f"(requested {quantity}, available {available_qty})"
                )

            deducted = await self.product_repo.deduct_quantity(conn, product_id, quantity)
            if deducted is None:
                raise BadRequestError("Insufficient product quantity available")

            unit_price = Decimal(product["unit_price"]).quantize(Decimal("0.01"))
            total_price = (unit_price * quantity).quantize(Decimal("0.01"))

            order = await self.order_repo.create(
                conn,
                user_id=customer.user_id,
                product_id=product_id,
                quantity=quantity,
                unit_price=unit_price,
                total_price=total_price,
                selected_color=canonical_color,
                selected_size=canonical_size,
                customer_first_name=customer.first_name,
                customer_last_name=customer.last_name,
                customer_age=customer.age,
                customer_phone=customer.phone,
                delivery_number=customer.delivery_number,
                delivery_address=customer.delivery_address,
                status=OrderStatus.PENDING.value,
            )

        response = OrderResponse.model_validate(order)
        order_label = "preorder" if product["order_type"] == "PRE_ORDER" else "order"
        await self.push_service.notify_admins(
            conn,
            title=f"New {order_label} received",
            body=f"{product['name']} has a new {order_label}.",
        )
        return response

    async def list_orders(
        self,
        conn: AsyncConnection[dict[str, Any]],
        *,
        current_user: dict[str, Any],
        status: OrderStatus | None = None,
        product_id: UUID | None = None,
        user_id: UUID | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> PaginatedResponse[OrderResponse]:
        """List all orders for ADMIN, or only the authenticated user's own orders for USER."""
        is_admin = current_user["role"] == UserRole.ADMIN.value
        effective_user_id = user_id if is_admin else current_user["id"]

        offset = (page - 1) * page_size
        rows, total = await self.order_repo.list_orders(
            conn,
            user_id=effective_user_id,
            status=status.value if status else None,
            product_id=product_id,
            limit=page_size,
            offset=offset,
        )
        pages = math.ceil(total / page_size) if total > 0 else 0
        return PaginatedResponse(
            items=[OrderResponse.model_validate(row) for row in rows],
            total=total,
            page=page,
            page_size=page_size,
            pages=pages,
        )

    async def get_order(
        self,
        conn: AsyncConnection[dict[str, Any]],
        order_id: UUID,
        current_user: dict[str, Any],
    ) -> OrderResponse:
        """Retrieve a single order with database-level ownership enforcement."""
        is_admin = current_user["role"] == UserRole.ADMIN.value
        owner_filter = None if is_admin else current_user["id"]

        order = await self.order_repo.get_by_id(conn, order_id, owner_user_id=owner_filter)
        if order is None:
            raise NotFoundError("Order not found")
        return OrderResponse.model_validate(order)

    async def update_order(
        self,
        conn: AsyncConnection[dict[str, Any]],
        order_id: UUID,
        payload: OrderUpdateRequest,
    ) -> OrderResponse:
        """Admin-only order update with stock-aware status changes."""
        fields = payload.model_dump(exclude_unset=True)

        async with conn.transaction():
            existing = await self.order_repo.get_by_id_for_update(conn, order_id)
            if existing is None:
                raise NotFoundError("Order not found")

            clean_fields: dict[str, Any] = {}

            if "delivery_address" in fields and fields["delivery_address"] is not None:
                clean_fields["delivery_address"] = fields["delivery_address"]

            if "selected_color" in fields or "selected_size" in fields:
                product = await self.product_repo.get_by_id(conn, existing["product_id"])
                if product is None:
                    raise NotFoundError("Associated product not found")
                if "selected_color" in fields:
                    clean_fields["selected_color"] = match_available_option(
                        fields["selected_color"],
                        list(product["available_colors"]),
                        "color",
                    )
                if "selected_size" in fields:
                    clean_fields["selected_size"] = match_available_option(
                        fields["selected_size"],
                        list(product["available_sizes"]),
                        "size",
                    )

            if "status" in fields and fields["status"] is not None:
                current_status = OrderStatus(existing["status"])
                new_status = OrderStatus(fields["status"])
                if new_status != current_status:
                    quantity = int(existing["quantity"])
                    if (
                        current_status == OrderStatus.CANCELLED
                        and new_status != OrderStatus.CANCELLED
                    ):
                        product = await self.product_repo.get_by_id_for_update(
                            conn, existing["product_id"]
                        )
                        if product is None:
                            raise NotFoundError("Associated product not found")
                        available_quantity = int(product["quantity"])
                        if available_quantity < quantity:
                            raise BadRequestError(
                                "Insufficient product quantity available "
                                f"(requested {quantity}, available {available_quantity})"
                            )
                        deducted = await self.product_repo.deduct_quantity(
                            conn, existing["product_id"], quantity
                        )
                        if deducted is None:
                            raise BadRequestError("Insufficient product quantity available")
                    elif (
                        current_status != OrderStatus.CANCELLED
                        and new_status == OrderStatus.CANCELLED
                    ):
                        await self.product_repo.restore_quantity(
                            conn, existing["product_id"], quantity
                        )

                    clean_fields["status"] = new_status.value

            updated = await self.order_repo.update(conn, order_id, clean_fields)
            if updated is None:
                raise NotFoundError("Order not found")
        return OrderResponse.model_validate(updated)

    async def delete_order(self, conn: AsyncConnection[dict[str, Any]], order_id: UUID) -> None:
        """Admin-only order deletion; restores product stock if order was not cancelled."""
        async with conn.transaction():
            existing = await self.order_repo.get_by_id_for_update(conn, order_id)
            if existing is None:
                raise NotFoundError("Order not found")

            if existing["status"] != OrderStatus.CANCELLED.value:
                await self.product_repo.restore_quantity(
                    conn, existing["product_id"], int(existing["quantity"])
                )

            await self.order_repo.delete(conn, order_id)
