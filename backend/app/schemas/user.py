"""User schemas for API validation and serialization."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.common import UserRole
from app.utils.validators import normalize_and_validate_phone, validate_non_empty_text


class UserBase(BaseModel):
    """Shared validated user attributes."""

    first_name: str = Field(..., min_length=1, max_length=100, examples=["Amira"])
    last_name: str = Field(..., min_length=1, max_length=100, examples=["Ben Ali"])
    age: int = Field(..., ge=13, le=120, examples=[24])
    phone: str = Field(..., min_length=8, max_length=32, examples=["+21620123456"])
    home_address: str = Field(
        ..., min_length=1, max_length=1000, examples=["12 Avenue Habib Bourguiba, Tunis"]
    )

    @field_validator("first_name")
    @classmethod
    def check_first_name(cls, value: str) -> str:
        return validate_non_empty_text(value, "first_name", 100)

    @field_validator("last_name")
    @classmethod
    def check_last_name(cls, value: str) -> str:
        return validate_non_empty_text(value, "last_name", 100)

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value: str) -> str:
        return normalize_and_validate_phone(value)

    @field_validator("home_address")
    @classmethod
    def check_home_address(cls, value: str) -> str:
        return validate_non_empty_text(value, "home_address", 1000)


class UserCreateRequest(UserBase):
    """Admin-only user creation payload."""

    model_config = ConfigDict(extra="forbid")

    password: str = Field(..., min_length=8, max_length=128, examples=["StrongPass123!"])
    role: UserRole = Field(default=UserRole.USER)
    is_active: bool = Field(default=True)


class UserUpdateRequest(BaseModel):
    """Partial user update payload. Role and is_active changes require ADMIN privileges."""

    model_config = ConfigDict(extra="forbid")

    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)
    age: int | None = Field(default=None, ge=13, le=120)
    phone: str | None = Field(default=None, min_length=8, max_length=32)
    home_address: str | None = Field(default=None, min_length=1, max_length=1000)
    password: str | None = Field(default=None, min_length=8, max_length=128)
    role: UserRole | None = Field(default=None)
    is_active: bool | None = Field(default=None)

    @field_validator("first_name")
    @classmethod
    def check_first_name(cls, value: str | None) -> str | None:
        return validate_non_empty_text(value, "first_name", 100) if value is not None else None

    @field_validator("last_name")
    @classmethod
    def check_last_name(cls, value: str | None) -> str | None:
        return validate_non_empty_text(value, "last_name", 100) if value is not None else None

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value: str | None) -> str | None:
        return normalize_and_validate_phone(value) if value is not None else None

    @field_validator("home_address")
    @classmethod
    def check_home_address(cls, value: str | None) -> str | None:
        return validate_non_empty_text(value, "home_address", 1000) if value is not None else None


class UserResponse(BaseModel):
    """Safe user representation without password hashes or internal token metadata."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    first_name: str
    last_name: str
    age: int
    phone: str
    home_address: str
    role: UserRole
    is_active: bool
    created_at: datetime
    updated_at: datetime
