"""Authentication endpoints: register, login, and current user profile."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, status
from psycopg import AsyncConnection

from app.core.dependencies import get_current_user
from app.db.connection import get_db_connection
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse
from app.schemas.common import ErrorResponse
from app.schemas.user import UserResponse
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])
_auth_service = AuthService()


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new customer account",
    description=(
        "Public registration endpoint. Creates a standard `USER` account with an Argon2-hashed "
        "password. Admin roles cannot be assigned through public registration."
    ),
    responses={
        409: {"model": ErrorResponse, "description": "Phone number already registered"},
        422: {"description": "Validation error"},
    },
)
async def register(
    payload: RegisterRequest,
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> UserResponse:
    return await _auth_service.register(conn, payload)


@router.post(
    "/login",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK,
    summary="Authenticate and obtain a JWT access token",
    description=(
        "Verifies phone number and password credentials and returns a signed Bearer JWT "
        "access token alongside the authenticated user profile."
    ),
    responses={
        401: {"model": ErrorResponse, "description": "Invalid credentials or deactivated account"},
        422: {"description": "Validation error"},
    },
)
async def login(
    payload: LoginRequest,
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> TokenResponse:
    return await _auth_service.login(conn, payload)


@router.get(
    "/me",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
    summary="Get the currently authenticated user",
    description="Returns the profile of the authenticated user identified by the Bearer JWT.",
    responses={
        401: {"model": ErrorResponse, "description": "Missing, invalid, or revoked JWT"},
    },
)
async def get_me(
    current_user: dict[str, Any] = Depends(get_current_user),
) -> UserResponse:
    return UserResponse.model_validate(current_user)
