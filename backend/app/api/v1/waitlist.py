"""Waitlist signup and administrator listing endpoints."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from psycopg import AsyncConnection

from app.core.dependencies import get_optional_current_user, require_admin
from app.db.connection import get_db_connection
from app.schemas.common import ErrorResponse, PaginatedResponse
from app.schemas.waitlist import WaitlistEntryCreateRequest, WaitlistEntryResponse
from app.services.waitlist_service import WaitlistService

router = APIRouter(prefix="/waitlist", tags=["Waitlist"])
_waitlist_service = WaitlistService()


@router.post(
    "",
    response_model=WaitlistEntryResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Join a product waitlist",
    responses={
        400: {"model": ErrorResponse, "description": "Product does not accept waitlist entries"},
        404: {"model": ErrorResponse, "description": "Product not found"},
    },
)
async def create_waitlist_entry(
    payload: WaitlistEntryCreateRequest,
    current_user: dict[str, Any] | None = Depends(get_optional_current_user),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> WaitlistEntryResponse:
    return await _waitlist_service.create_entry(conn, payload, current_user)


@router.get(
    "",
    response_model=PaginatedResponse[WaitlistEntryResponse],
    summary="List product waitlist entries (Admin only)",
)
async def list_waitlist_entries(
    product_id: UUID | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=100, ge=1, le=100),
    _admin: dict[str, Any] = Depends(require_admin),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> PaginatedResponse[WaitlistEntryResponse]:
    return await _waitlist_service.list_entries(
        conn, page=page, page_size=page_size, product_id=product_id
    )
