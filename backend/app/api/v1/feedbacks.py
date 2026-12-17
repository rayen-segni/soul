"""Feedback endpoints supporting anonymous guests, authenticated users, and admins."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from psycopg import AsyncConnection

from app.core.dependencies import get_current_user, get_optional_current_user
from app.db.connection import get_db_connection
from app.schemas.common import ErrorResponse, PaginatedResponse
from app.schemas.feedback import (
    FeedbackCreateRequest,
    FeedbackResponse,
    FeedbackUpdateRequest,
)
from app.services.feedback_service import FeedbackService

router = APIRouter(prefix="/feedbacks", tags=["Feedbacks"])
_feedback_service = FeedbackService()


@router.post(
    "",
    response_model=FeedbackResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit feedback (anonymous or authenticated)",
    description=(
        "Allows authenticated users (automatically linked to `user_id`) or anonymous guests "
        "(`user_id = NULL`) to submit general or product-specific feedback."
    ),
    responses={
        401: {"model": ErrorResponse, "description": "Invalid Bearer token supplied"},
        404: {"model": ErrorResponse, "description": "Referenced product not found"},
    },
)
async def create_feedback(
    payload: FeedbackCreateRequest,
    current_user: dict[str, Any] | None = Depends(get_optional_current_user),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> FeedbackResponse:
    return await _feedback_service.create_feedback(conn, payload, current_user)


@router.get(
    "",
    response_model=PaginatedResponse[FeedbackResponse],
    status_code=status.HTTP_200_OK,
    summary="List feedbacks",
    description=(
        "Publicly lists customer and anonymous feedbacks without exposing personal information. "
        "Filtering by `user_id` is restricted to administrators."
    ),
    responses={
        403: {"model": ErrorResponse, "description": "Filtering by user_id requires ADMIN role"},
    },
)
async def list_feedbacks(
    product_id: UUID | None = Query(default=None, description="Filter by product UUID"),
    user_id: UUID | None = Query(default=None, description="Filter by user UUID (Admin only)"),
    rating: int | None = Query(default=None, ge=1, le=5, description="Filter by star rating (1-5)"),
    page: int = Query(default=1, ge=1, description="Page number (1-indexed)"),
    page_size: int = Query(default=20, ge=1, le=100, description="Items per page"),
    current_user: dict[str, Any] | None = Depends(get_optional_current_user),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> PaginatedResponse[FeedbackResponse]:
    return await _feedback_service.list_feedbacks(
        conn,
        current_user=current_user,
        product_id=product_id,
        user_id=user_id,
        rating=rating,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/{feedback_id}",
    response_model=FeedbackResponse,
    status_code=status.HTTP_200_OK,
    summary="Get a feedback record",
    description="Public endpoint to retrieve a single feedback entry by ID.",
    responses={
        404: {"model": ErrorResponse, "description": "Feedback not found"},
    },
)
async def get_feedback(
    feedback_id: UUID,
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> FeedbackResponse:
    return await _feedback_service.get_feedback(conn, feedback_id)


@router.patch(
    "/{feedback_id}",
    response_model=FeedbackResponse,
    status_code=status.HTTP_200_OK,
    summary="Update a feedback record",
    description="Allows the feedback author or an administrator to update content or rating.",
    responses={
        401: {"model": ErrorResponse, "description": "Unauthenticated"},
        403: {"model": ErrorResponse, "description": "Cannot modify another user's feedback"},
        404: {"model": ErrorResponse, "description": "Feedback not found"},
    },
)
async def update_feedback(
    feedback_id: UUID,
    payload: FeedbackUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> FeedbackResponse:
    return await _feedback_service.update_feedback(conn, feedback_id, payload, current_user)


@router.delete(
    "/{feedback_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a feedback record",
    description="Allows the feedback author or an administrator to delete a feedback entry.",
    responses={
        401: {"model": ErrorResponse, "description": "Unauthenticated"},
        403: {"model": ErrorResponse, "description": "Cannot delete another user's feedback"},
        404: {"model": ErrorResponse, "description": "Feedback not found"},
    },
)
async def delete_feedback(
    feedback_id: UUID,
    current_user: dict[str, Any] = Depends(get_current_user),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> Response:
    await _feedback_service.delete_feedback(conn, feedback_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
