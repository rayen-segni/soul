"""Preorder schemas for authenticated users, guests, and admin management."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.common import OrderStatus
from app.utils.validators import (
    normalize_and_validate_phone,
    validate_non_empty_text,
)


class AuthenticatedOrderCreateRequest(BaseModel):
    """Payload for an authenticated user placing a preorder."""

    model_config = ConfigDict(extra="forbid")

    product_id: UUID
    quantity: int = Field(..., gt=0, examples=[2])
    selected_color: str | None = Field(default=None, max_length=64, examples=["Black"])
    selected_size: str | None = Field(default=None, max_length=32, examples=["L"])
    delivery_number: str | None = Field(
        default=None, min_length=8, max_length=32, examples=["+21620123456"]
    )
    delivery_address: str = Field(
        ..., min_length=1, max_length=1000, examples=["24 Rue de Marseille, Tunis"]
    )

    @field_validator("selected_color")
    @classmethod
    def check_selected_color(cls, value: str | None) -> str | None:
        return validate_non_empty_text(value, "selected_color", 64) if value is not None else None

    @field_validator("selected_size")
    @classmethod
    def check_selected_size(cls, value: str | None) -> str | None:
        return validate_non_empty_text(value, "selected_size", 32) if value is not None else None

    @field_validator("delivery_number")
    @classmethod
    def check_delivery_number(cls, value: str | None) -> str | None:
        return normalize_and_validate_phone(value) if value is not None else None

    @field_validator("delivery_address")
    @classmethod
    def check_delivery_address(cls, value: str) -> str:
        return validate_non_empty_text(value, "delivery_address", 1000)


class GuestCustomerInfo(BaseModel):
    """Customer contact and delivery snapshot required for guest preorders."""

    model_config = ConfigDict(extra="forbid")

    first_name: str = Field(..., min_length=1, max_length=100, examples=["John"])
    last_name: str = Field(..., min_length=1, max_length=100, examples=["Doe"])
    age: int = Field(..., ge=13, le=120, examples=[25])
    phone: str = Field(..., min_length=8, max_length=32, examples=["+21620123456"])
    delivery_address: str = Field(
        ..., min_length=1, max_length=1000, examples=["15 Avenue de Paris, Sousse"]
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

    @field_validator("delivery_address")
    @classmethod
    def check_delivery_address(cls, value: str) -> str:
        return validate_non_empty_text(value, "delivery_address", 1000)


class GuestOrderCreateRequest(BaseModel):
    """Payload for an unauthenticated guest placing a preorder."""

    model_config = ConfigDict(extra="forbid")

    product_id: UUID
    quantity: int = Field(..., gt=0, examples=[1])
    selected_color: str | None = Field(default=None, max_length=64, examples=["Black"])
    selected_size: str | None = Field(default=None, max_length=32, examples=["M"])
    customer: GuestCustomerInfo

    @field_validator("selected_color")
    @classmethod
    def check_selected_color(cls, value: str | None) -> str | None:
        return validate_non_empty_text(value, "selected_color", 64) if value is not None else None

    @field_validator("selected_size")
    @classmethod
    def check_selected_size(cls, value: str | None) -> str | None:
        return validate_non_empty_text(value, "selected_size", 32) if value is not None else None


class OrderUpdateRequest(BaseModel):
    """Admin-only partial order update payload."""

    model_config = ConfigDict(extra="forbid")

    status: OrderStatus | None = None
    delivery_address: str | None = Field(default=None, min_length=1, max_length=1000)
    selected_color: str | None = Field(default=None, max_length=64)
    selected_size: str | None = Field(default=None, max_length=32)

    @field_validator("delivery_address")
    @classmethod
    def check_delivery_address(cls, value: str | None) -> str | None:
        return (
            validate_non_empty_text(value, "delivery_address", 1000)
            if value is not None
            else None
        )

    @field_validator("selected_color")
    @classmethod
    def check_selected_color(cls, value: str | None) -> str | None:
        return validate_non_empty_text(value, "selected_color", 64) if value is not None else None

    @field_validator("selected_size")
    @classmethod
    def check_selected_size(cls, value: str | None) -> str | None:
        return validate_non_empty_text(value, "selected_size", 32) if value is not None else None


class OrderResponse(BaseModel):
    """Preorder record serialization model."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID | None
    product_id: UUID
    quantity: int
    unit_price: Decimal
    total_price: Decimal
    selected_color: str | None
    selected_size: str | None
    customer_first_name: str
    customer_last_name: str
    customer_age: int
    customer_phone: str
    delivery_number: str
    delivery_address: str
    status: OrderStatus
    created_at: datetime
    updated_at: datetime
