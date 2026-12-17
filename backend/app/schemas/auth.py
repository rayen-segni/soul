"""Authentication request and response schemas."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.user import UserBase, UserResponse
from app.utils.validators import normalize_and_validate_phone


class RegisterRequest(UserBase):
    """Public self-registration payload (always creates a USER account)."""

    model_config = ConfigDict(extra="forbid")

    password: str = Field(..., min_length=8, max_length=128, examples=["MySecurePass123!"])


class LoginRequest(BaseModel):
    """Credentials payload for JWT login."""

    model_config = ConfigDict(extra="forbid")

    phone: str = Field(..., min_length=8, max_length=32, examples=["+21620123456"])
    password: str = Field(..., min_length=1, max_length=128, examples=["MySecurePass123!"])

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value: str) -> str:
        return normalize_and_validate_phone(value)


class TokenResponse(BaseModel):
    """JWT access token response returned on successful authentication."""

    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse
