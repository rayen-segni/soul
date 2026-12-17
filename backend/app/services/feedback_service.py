"""Feedback service managing anonymous and authenticated customer reviews."""

from __future__ import annotations

import math
from typing import Any
from uuid import UUID

from psycopg import AsyncConnection

from app.core.exceptions import ForbiddenError, NotFoundError
from app.repositories.feedback_repository import FeedbackRepository
from app.repositories.product_repository import ProductRepository
from app.schemas.common import PaginatedResponse, UserRole
from app.schemas.feedback import (
    FeedbackCreateRequest,
    FeedbackResponse,
    FeedbackUpdateRequest,
)


class FeedbackService:
    """Business logic for customer and anonymous feedbacks."""

    def __init__(
        self,
        feedback_repository: FeedbackRepository | None = None,
        product_repository: ProductRepository | None = None,
    ) -> None:
        self.feedback_repo = feedback_repository or FeedbackRepository()
        self.product_repo = product_repository or ProductRepository()

    async def create_feedback(
        self,
        conn: AsyncConnection[dict[str, Any]],
        payload: FeedbackCreateRequest,
        current_user: dict[str, Any] | None,
    ) -> FeedbackResponse:
        """Create feedback linked to the user (or anonymously if guest) and optional product."""
        async with conn.transaction():
            if payload.product_id is not None:
                product = await self.product_repo.get_by_id(conn, payload.product_id)
                if product is None:
                    raise NotFoundError("Referenced product not found")

            user_id = current_user["id"] if current_user is not None else None
            feedback = await self.feedback_repo.create(
                conn,
                user_id=user_id,
                product_id=payload.product_id,
                content=payload.content,
                rating=payload.rating,
            )
        return FeedbackResponse.model_validate(feedback)

    async def list_feedbacks(
        self,
        conn: AsyncConnection[dict[str, Any]],
        *,
        current_user: dict[str, Any] | None,
        product_id: UUID | None = None,
        user_id: UUID | None = None,
        rating: int | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> PaginatedResponse[FeedbackResponse]:
        """List feedbacks publicly; filtering by `user_id` is restricted to ADMIN."""
        is_admin = current_user is not None and current_user["role"] == UserRole.ADMIN.value
        if user_id is not None and not is_admin:
            raise ForbiddenError("Filtering feedbacks by user_id is restricted to administrators")

        offset = (page - 1) * page_size
        rows, total = await self.feedback_repo.list_feedbacks(
            conn,
            product_id=product_id,
            user_id=user_id,
            rating=rating,
            limit=page_size,
            offset=offset,
        )
        pages = math.ceil(total / page_size) if total > 0 else 0
        return PaginatedResponse(
            items=[FeedbackResponse.model_validate(row) for row in rows],
            total=total,
            page=page,
            page_size=page_size,
            pages=pages,
        )

    async def get_feedback(
        self, conn: AsyncConnection[dict[str, Any]], feedback_id: UUID
    ) -> FeedbackResponse:
        feedback = await self.feedback_repo.get_by_id(conn, feedback_id)
        if feedback is None:
            raise NotFoundError("Feedback not found")
        return FeedbackResponse.model_validate(feedback)

    async def update_feedback(
        self,
        conn: AsyncConnection[dict[str, Any]],
        feedback_id: UUID,
        payload: FeedbackUpdateRequest,
        current_user: dict[str, Any],
    ) -> FeedbackResponse:
        """Update feedback; allowed for the owning user or an administrator."""
        async with conn.transaction():
            existing = await self.feedback_repo.get_by_id(conn, feedback_id)
            if existing is None:
                raise NotFoundError("Feedback not found")

            is_admin = current_user["role"] == UserRole.ADMIN.value
            if not is_admin and existing["user_id"] != current_user["id"]:
                raise ForbiddenError("You can only modify your own feedback")

            fields = payload.model_dump(exclude_unset=True)
            if "content" in fields and fields["content"] is None:
                fields.pop("content")

            updated = await self.feedback_repo.update(conn, feedback_id, fields)
            assert updated is not None
        return FeedbackResponse.model_validate(updated)

    async def delete_feedback(
        self,
        conn: AsyncConnection[dict[str, Any]],
        feedback_id: UUID,
        current_user: dict[str, Any],
    ) -> None:
        """Delete feedback; allowed for the owning user or an administrator."""
        async with conn.transaction():
            existing = await self.feedback_repo.get_by_id(conn, feedback_id)
            if existing is None:
                raise NotFoundError("Feedback not found")

            is_admin = current_user["role"] == UserRole.ADMIN.value
            if not is_admin and existing["user_id"] != current_user["id"]:
                raise ForbiddenError("You can only delete your own feedback")

            await self.feedback_repo.delete(conn, feedback_id)
