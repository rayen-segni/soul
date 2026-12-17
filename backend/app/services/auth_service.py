"""Authentication service: registration, credential verification, and JWT issuance."""

from __future__ import annotations

from typing import Any

from psycopg import AsyncConnection

from app.core.exceptions import UnauthorizedError
from app.core.security import create_access_token, hash_password, verify_password
from app.repositories.user_repository import UserRepository
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse
from app.schemas.common import UserRole
from app.schemas.user import UserResponse


class AuthService:
    """Coordinates user registration, login, and token creation."""

    def __init__(self, user_repository: UserRepository | None = None) -> None:
        self.user_repo = user_repository or UserRepository()

    async def register(
        self, conn: AsyncConnection[dict[str, Any]], payload: RegisterRequest
    ) -> UserResponse:
        """Register a new standard USER account (never ADMIN)."""
        password_hash = hash_password(payload.password)
        async with conn.transaction():
            user = await self.user_repo.create(
                conn,
                first_name=payload.first_name,
                last_name=payload.last_name,
                age=payload.age,
                phone=payload.phone,
                home_address=payload.home_address,
                role=UserRole.USER.value,
                password_hash=password_hash,
                is_active=True,
            )
        return UserResponse.model_validate(user)

    async def login(
        self, conn: AsyncConnection[dict[str, Any]], payload: LoginRequest
    ) -> TokenResponse:
        """Verify credentials and issue a signed JWT access token."""
        user = await self.user_repo.get_by_phone_with_password(conn, payload.phone)
        if user is None or not verify_password(payload.password, user["password_hash"]):
            raise UnauthorizedError("Invalid phone number or password")

        if not user["is_active"]:
            raise UnauthorizedError("User account is deactivated")

        access_token, expires_in = create_access_token(
            user_id=user["id"],
            role=user["role"],
            token_version=int(user["token_version"]),
        )
        return TokenResponse(
            access_token=access_token,
            expires_in=expires_in,
            user=UserResponse.model_validate(user),
        )
