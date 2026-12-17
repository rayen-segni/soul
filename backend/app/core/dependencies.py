"""Reusable FastAPI dependencies for authentication and role-based authorization."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any
from uuid import UUID

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from psycopg import AsyncConnection

from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.security import decode_access_token
from app.db.connection import get_db_connection
from app.repositories.user_repository import UserRepository
from app.schemas.common import UserRole

bearer_scheme = HTTPBearer(auto_error=False)
_user_repository = UserRepository()


async def _resolve_user_from_token(
    token: str,
    conn: AsyncConnection[dict[str, Any]],
) -> dict[str, Any]:
    payload = decode_access_token(token)
    user_id = UUID(str(payload["sub"]))

    user = await _user_repository.get_by_id(conn, user_id)
    if user is None:
        raise UnauthorizedError("User account not found")
    if not user["is_active"]:
        raise UnauthorizedError("User account is deactivated")
    if user["role"] != payload["role"] or int(user["token_version"]) != int(payload["tv"]):
        raise UnauthorizedError("Authentication token has been revoked; please log in again")

    return user


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> dict[str, Any]:
    """Authenticate a Bearer JWT and return the active user record."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise UnauthorizedError("Authentication credentials were not provided")
    return await _resolve_user_from_token(credentials.credentials, conn)


async def get_optional_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> dict[str, Any] | None:
    """Return the authenticated user when a Bearer token is supplied, or None for guests."""
    if credentials is None:
        return None
    if credentials.scheme.lower() != "bearer":
        raise UnauthorizedError("Invalid authentication scheme")
    return await _resolve_user_from_token(credentials.credentials, conn)


def require_roles(*allowed_roles: UserRole) -> Callable[..., Any]:
    """Build a dependency enforcing that the authenticated user has one of `allowed_roles`."""

    async def _role_guard(
        current_user: dict[str, Any] = Depends(get_current_user),
    ) -> dict[str, Any]:
        if UserRole(current_user["role"]) not in allowed_roles:
            raise ForbiddenError("You do not have permission to perform this action")
        return current_user

    return _role_guard


require_admin = require_roles(UserRole.ADMIN)
