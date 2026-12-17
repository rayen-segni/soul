"""User management endpoints with RBAC and ownership verification."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from psycopg import AsyncConnection

from app.core.dependencies import get_current_user, require_admin
from app.db.connection import get_db_connection
from app.schemas.common import ErrorResponse, PaginatedResponse, UserRole
from app.schemas.user import UserCreateRequest, UserResponse, UserUpdateRequest
from app.services.user_service import UserService

router = APIRouter(prefix="/users", tags=["Users"])
_user_service = UserService()


@router.post(
    "",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a user (Admin only)",
    description="Allows an authenticated ADMIN to create a new USER or ADMIN account.",
    responses={
        401: {"model": ErrorResponse, "description": "Unauthenticated"},
        403: {"model": ErrorResponse, "description": "Admin role required"},
        409: {"model": ErrorResponse, "description": "Phone number already exists"},
    },
)
async def create_user(
    payload: UserCreateRequest,
    _admin: dict[str, Any] = Depends(require_admin),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> UserResponse:
    return await _user_service.create_user(conn, payload)


@router.get(
    "",
    response_model=PaginatedResponse[UserResponse],
    status_code=status.HTTP_200_OK,
    summary="List all users (Admin only)",
    description=(
        "Returns a paginated list of users with optional filtering by role and active status."
    ),
    responses={
        401: {"model": ErrorResponse, "description": "Unauthenticated"},
        403: {"model": ErrorResponse, "description": "Admin role required"},
    },
)
async def list_users(
    role: UserRole | None = Query(default=None, description="Filter by user role"),
    is_active: bool | None = Query(default=None, description="Filter by active status"),
    page: int = Query(default=1, ge=1, description="Page number (1-indexed)"),
    page_size: int = Query(default=20, ge=1, le=100, description="Items per page"),
    _admin: dict[str, Any] = Depends(require_admin),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> PaginatedResponse[UserResponse]:
    return await _user_service.list_users(
        conn, role=role, is_active=is_active, page=page, page_size=page_size
    )


@router.get(
    "/{user_id}",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
    summary="Get a user profile",
    description="Admins can retrieve any user; standard users can only retrieve their own profile.",
    responses={
        401: {"model": ErrorResponse, "description": "Unauthenticated"},
        403: {"model": ErrorResponse, "description": "Cannot access another user's profile"},
        404: {"model": ErrorResponse, "description": "User not found"},
    },
)
async def get_user(
    user_id: UUID,
    current_user: dict[str, Any] = Depends(get_current_user),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> UserResponse:
    return await _user_service.get_user(conn, user_id, current_user)


@router.patch(
    "/{user_id}",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
    summary="Update a user profile",
    description=(
        "Admins can update any user including `role` and `is_active`. Standard users can only "
        "update their own profile fields and cannot change their role or active status."
    ),
    responses={
        401: {"model": ErrorResponse, "description": "Unauthenticated"},
        403: {
            "model": ErrorResponse,
            "description": "Insufficient permissions or privilege escalation",
        },
        404: {"model": ErrorResponse, "description": "User not found"},
        409: {"model": ErrorResponse, "description": "Phone number already in use"},
    },
)
async def update_user(
    user_id: UUID,
    payload: UserUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> UserResponse:
    return await _user_service.update_user(conn, user_id, payload, current_user)


@router.delete(
    "/{user_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a user (Admin only)",
    description=(
        "Deletes a user account. Historical orders and feedbacks remain preserved with "
        "`user_id` set to `NULL`."
    ),
    responses={
        401: {"model": ErrorResponse, "description": "Unauthenticated"},
        403: {"model": ErrorResponse, "description": "Admin role required"},
        404: {"model": ErrorResponse, "description": "User not found"},
    },
)
async def delete_user(
    user_id: UUID,
    current_user: dict[str, Any] = Depends(require_admin),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> Response:
    await _user_service.delete_user(conn, user_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
