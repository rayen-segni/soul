"""Preorder endpoints supporting authenticated users, guests, and admin management."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from psycopg import AsyncConnection

from app.core.dependencies import get_current_user, require_admin
from app.core.exceptions import ForbiddenError
from app.db.connection import get_db_connection
from app.schemas.common import ErrorResponse, OrderStatus, PaginatedResponse, UserRole
from app.schemas.order import (
    AuthenticatedOrderCreateRequest,
    GuestOrderCreateRequest,
    OrderResponse,
    OrderUpdateRequest,
)
from app.services.order_service import OrderService

router = APIRouter(prefix="/orders", tags=["Orders"])
_order_service = OrderService()


@router.post(
    "",
    response_model=OrderResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a preorder as an authenticated user",
    description=(
        "Creates a preorder using the authenticated user's profile snapshot (`first_name`, "
        "`last_name`, `age`, `phone`). Only `delivery_address` and item selection are required. "
        "Pricing and inventory validation are enforced atomically on the server."
    ),
    responses={
        400: {
            "model": ErrorResponse,
            "description": "Inactive product, invalid option, or insufficient quantity",
        },
        401: {"model": ErrorResponse, "description": "Unauthenticated"},
        404: {"model": ErrorResponse, "description": "Product not found"},
    },
)
async def create_authenticated_order(
    payload: AuthenticatedOrderCreateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> OrderResponse:
    return await _order_service.create_authenticated_order(conn, payload, current_user)


@router.post(
    "/guest",
    response_model=OrderResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a preorder as a guest visitor",
    description=(
        "Public endpoint allowing an unauthenticated visitor to submit a preorder with their "
        "customer snapshot (`user_id` is stored as `NULL`)."
    ),
    responses={
        400: {
            "model": ErrorResponse,
            "description": "Inactive product, invalid option, or insufficient quantity",
        },
        404: {"model": ErrorResponse, "description": "Product not found"},
    },
)
async def create_guest_order(
    payload: GuestOrderCreateRequest,
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> OrderResponse:
    return await _order_service.create_guest_order(conn, payload)


@router.get(
    "",
    response_model=PaginatedResponse[OrderResponse],
    status_code=status.HTTP_200_OK,
    summary="List preorders",
    description=(
        "Admins receive all preorders (filtered by `user_id`, `product_id`, or `status`). "
        "Authenticated standard users receive only their own preorders."
    ),
    responses={
        401: {"model": ErrorResponse, "description": "Unauthenticated"},
        403: {
            "model": ErrorResponse,
            "description": "Non-admin attempted to filter by another user_id",
        },
    },
)
async def list_orders(
    status_filter: OrderStatus | None = Query(
        default=None, alias="status", description="Filter by order status"
    ),
    product_id: UUID | None = Query(default=None, description="Filter by product UUID"),
    user_id: UUID | None = Query(default=None, description="Filter by user UUID (Admin only)"),
    page: int = Query(default=1, ge=1, description="Page number (1-indexed)"),
    page_size: int = Query(default=20, ge=1, le=100, description="Items per page"),
    current_user: dict[str, Any] = Depends(get_current_user),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> PaginatedResponse[OrderResponse]:
    if (
        user_id is not None
        and current_user["role"] != UserRole.ADMIN.value
        and user_id != current_user["id"]
    ):
        raise ForbiddenError("Only administrators can filter orders by another user")

    return await _order_service.list_orders(
        conn,
        current_user=current_user,
        status=status_filter,
        product_id=product_id,
        user_id=user_id,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/{order_id}",
    response_model=OrderResponse,
    status_code=status.HTTP_200_OK,
    summary="Get a single preorder",
    description=(
        "Admins can retrieve any order. Standard users can retrieve only their own orders; "
        "other users' orders and guest orders return `404` without leaking existence."
    ),
    responses={
        401: {"model": ErrorResponse, "description": "Unauthenticated"},
        404: {"model": ErrorResponse, "description": "Order not found"},
    },
)
async def get_order(
    order_id: UUID,
    current_user: dict[str, Any] = Depends(get_current_user),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> OrderResponse:
    return await _order_service.get_order(conn, order_id, current_user)


@router.patch(
    "/{order_id}",
    response_model=OrderResponse,
    status_code=status.HTTP_200_OK,
    summary="Update a preorder (Admin only)",
    description=(
        "Allows administrators to update order status, delivery address, or selected variant. "
        "Changing an order to `CANCELLED` restores product inventory; changing it out of "
        "`CANCELLED` reserves inventory again and requires sufficient stock."
    ),
    responses={
        400: {
            "model": ErrorResponse,
            "description": "Insufficient inventory or invalid variant option",
        },
        401: {"model": ErrorResponse, "description": "Unauthenticated"},
        403: {"model": ErrorResponse, "description": "Admin role required"},
        404: {"model": ErrorResponse, "description": "Order not found"},
    },
)
async def update_order(
    order_id: UUID,
    payload: OrderUpdateRequest,
    _admin: dict[str, Any] = Depends(require_admin),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> OrderResponse:
    return await _order_service.update_order(conn, order_id, payload)


@router.delete(
    "/{order_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a preorder (Admin only)",
    description=(
        "Deletes a preorder record and restores reserved product quantity if not cancelled."
    ),
    responses={
        401: {"model": ErrorResponse, "description": "Unauthenticated"},
        403: {"model": ErrorResponse, "description": "Admin role required"},
        404: {"model": ErrorResponse, "description": "Order not found"},
    },
)
async def delete_order(
    order_id: UUID,
    _admin: dict[str, Any] = Depends(require_admin),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> Response:
    await _order_service.delete_order(conn, order_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
