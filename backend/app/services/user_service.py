"""User management service enforcing role-based access and ownership rules."""

from __future__ import annotations

import math
from typing import Any
from uuid import UUID

from psycopg import AsyncConnection

from app.core.exceptions import ForbiddenError, NotFoundError
from app.core.security import hash_password
from app.repositories.user_repository import UserRepository
from app.schemas.common import PaginatedResponse, UserRole
from app.schemas.user import UserCreateRequest, UserResponse, UserUpdateRequest


class UserService:
    """Business logic for user management and profile self-service."""

    def __init__(self, user_repository: UserRepository | None = None) -> None:
        self.user_repo = user_repository or UserRepository()

    async def create_user(
        self, conn: AsyncConnection[dict[str, Any]], payload: UserCreateRequest
    ) -> UserResponse:
        """Admin-only user creation."""
        password_hash = hash_password(payload.password)
        async with conn.transaction():
            user = await self.user_repo.create(
                conn,
                first_name=payload.first_name,
                last_name=payload.last_name,
                age=payload.age,
                phone=payload.phone,
                home_address=payload.home_address,
                role=payload.role.value,
                password_hash=password_hash,
                is_active=payload.is_active,
            )
        return UserResponse.model_validate(user)

    async def list_users(
        self,
        conn: AsyncConnection[dict[str, Any]],
        *,
        role: UserRole | None = None,
        is_active: bool | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> PaginatedResponse[UserResponse]:
        """Admin-only paginated user listing."""
        offset = (page - 1) * page_size
        rows, total = await self.user_repo.list_users(
            conn,
            role=role.value if role else None,
            is_active=is_active,
            limit=page_size,
            offset=offset,
        )
        pages = math.ceil(total / page_size) if total > 0 else 0
        return PaginatedResponse(
            items=[UserResponse.model_validate(row) for row in rows],
            total=total,
            page=page,
            page_size=page_size,
            pages=pages,
        )

    async def get_user(
        self,
        conn: AsyncConnection[dict[str, Any]],
        target_user_id: UUID,
        current_user: dict[str, Any],
    ) -> UserResponse:
        """Retrieve a user profile; non-admins can only retrieve their own profile."""
        is_admin = current_user["role"] == UserRole.ADMIN.value
        if not is_admin and target_user_id != current_user["id"]:
            raise ForbiddenError("You can only view your own profile")

        user = await self.user_repo.get_by_id(conn, target_user_id)
        if user is None:
            raise NotFoundError("User not found")
        return UserResponse.model_validate(user)

    async def update_user(
        self,
        conn: AsyncConnection[dict[str, Any]],
        target_user_id: UUID,
        payload: UserUpdateRequest,
        current_user: dict[str, Any],
    ) -> UserResponse:
        """Update a user profile while preventing privilege escalation."""
        is_admin = current_user["role"] == UserRole.ADMIN.value
        if not is_admin and target_user_id != current_user["id"]:
            raise ForbiddenError("You can only update your own profile")

        if not is_admin and (payload.role is not None or payload.is_active is not None):
            raise ForbiddenError("Only administrators can modify user role or active status")

        fields: dict[str, Any] = payload.model_dump(exclude_unset=True)
        if "password" in fields:
            raw_password = fields.pop("password")
            if raw_password is not None:
                fields["password_hash"] = hash_password(raw_password)
        if "role" in fields and fields["role"] is not None:
            fields["role"] = UserRole(fields["role"]).value

        # Strip None values for non-nullable user columns if explicitly passed as null
        clean_fields = {k: v for k, v in fields.items() if v is not None}

        async with conn.transaction():
            updated = await self.user_repo.update(conn, target_user_id, clean_fields)
            if updated is None:
                raise NotFoundError("User not found")
        return UserResponse.model_validate(updated)

    async def delete_user(
        self,
        conn: AsyncConnection[dict[str, Any]],
        target_user_id: UUID,
        current_user: dict[str, Any],
    ) -> None:
        """Admin-only user deletion (preserves historical orders and feedbacks)."""
        if current_user["role"] != UserRole.ADMIN.value:
            raise ForbiddenError("Only administrators can delete users")

        async with conn.transaction():
            deleted = await self.user_repo.delete(conn, target_user_id)
            if not deleted:
                raise NotFoundError("User not found")
