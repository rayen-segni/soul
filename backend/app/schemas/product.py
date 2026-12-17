"""Product schemas for catalog management, search, and serialization."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.utils.validators import normalize_string_list, validate_non_empty_text


class ProductCreateRequest(BaseModel):
    """Admin-only product creation payload."""

    model_config = ConfigDict(extra="forbid")

    reference: str = Field(..., min_length=1, max_length=64, examples=["SOUL-HD-001"])
    name: str = Field(..., min_length=1, max_length=200, examples=["Heavyweight Oversized Hoodie"])
    unit_price: Decimal = Field(..., gt=0, max_digits=12, decimal_places=2, examples=["149.00"])
    quantity: int = Field(..., ge=0, examples=[50])
    available_colors: list[str] = Field(..., min_length=1, examples=[["Black", "Sand", "Olive"]])
    available_sizes: list[str] = Field(..., min_length=1, examples=[["S", "M", "L", "XL"]])
    description: str | None = Field(
        default=None,
        max_length=5000,
        examples=["480gsm combed organic cotton oversized hoodie."],
    )
    is_active: bool = Field(default=True)

    @field_validator("reference")
    @classmethod
    def check_reference(cls, value: str) -> str:
        return validate_non_empty_text(value, "reference", 64)

    @field_validator("name")
    @classmethod
    def check_name(cls, value: str) -> str:
        return validate_non_empty_text(value, "name", 200)

    @field_validator("available_colors")
    @classmethod
    def check_colors(cls, value: list[str]) -> list[str]:
        return normalize_string_list(value, "available_colors")

    @field_validator("available_sizes")
    @classmethod
    def check_sizes(cls, value: list[str]) -> list[str]:
        return normalize_string_list(value, "available_sizes")

    @field_validator("description")
    @classmethod
    def check_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None


class ProductUpdateRequest(BaseModel):
    """Admin-only partial product update payload."""

    model_config = ConfigDict(extra="forbid")

    reference: str | None = Field(default=None, min_length=1, max_length=64)
    name: str | None = Field(default=None, min_length=1, max_length=200)
    unit_price: Decimal | None = Field(default=None, gt=0, max_digits=12, decimal_places=2)
    quantity: int | None = Field(default=None, ge=0)
    available_colors: list[str] | None = Field(default=None, min_length=1)
    available_sizes: list[str] | None = Field(default=None, min_length=1)
    description: str | None = Field(default=None, max_length=5000)
    is_active: bool | None = Field(default=None)

    @field_validator("reference")
    @classmethod
    def check_reference(cls, value: str | None) -> str | None:
        return validate_non_empty_text(value, "reference", 64) if value is not None else None

    @field_validator("name")
    @classmethod
    def check_name(cls, value: str | None) -> str | None:
        return validate_non_empty_text(value, "name", 200) if value is not None else None

    @field_validator("available_colors")
    @classmethod
    def check_colors(cls, value: list[str] | None) -> list[str] | None:
        return normalize_string_list(value, "available_colors") if value is not None else None

    @field_validator("available_sizes")
    @classmethod
    def check_sizes(cls, value: list[str] | None) -> list[str] | None:
        return normalize_string_list(value, "available_sizes") if value is not None else None


class ProductResponse(BaseModel):
    """Product serialization model."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    reference: str
    name: str
    unit_price: Decimal
    quantity: int
    available_colors: list[str]
    available_sizes: list[str]
    description: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime


ProductSortField = Literal["created_at", "unit_price", "name", "quantity"]
SortDirection = Literal["asc", "desc"]
