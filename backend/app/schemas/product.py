"""Product schemas for catalog management, search, and serialization."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.common import ProductOrderType
from app.utils.picture_storage import is_valid_image_url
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
    image_url: str | None = Field(
        default=None,
        max_length=512,
        examples=["/pcitures/0123456789abcdef0123456789abcdef.jpg"],
    )
    is_active: bool = Field(default=True)
    order_type: ProductOrderType = ProductOrderType.PRE_ORDER
    is_customizable: bool = True
    customization_opens_at: date | None = None

    @model_validator(mode="after")
    def validate_customization(self) -> ProductCreateRequest:
        if not self.is_customizable:
            if self.order_type != ProductOrderType.WAITLIST:
                raise ValueError("Only waitlist products can have customization disabled.")
            if self.customization_opens_at is None:
                raise ValueError("An opening date is required when customization is disabled.")
        return self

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

    @field_validator("image_url")
    @classmethod
    def check_image_url(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            return None
        if not is_valid_image_url(stripped):
            raise ValueError(
                "image_url must be a valid product picture path or http(s) URL."
            )
        return stripped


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
    image_url: str | None = Field(default=None, max_length=512)
    is_active: bool | None = Field(default=None)
    order_type: ProductOrderType | None = None
    is_customizable: bool | None = None
    customization_opens_at: date | None = None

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

    @field_validator("image_url")
    @classmethod
    def check_image_url(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            return None
        if not is_valid_image_url(stripped):
            raise ValueError(
                "image_url must be a valid product picture path or http(s) URL."
            )
        return stripped


ProductImageAngle = Literal["front", "back", "left", "right", "detail", "additional"]


class ProductImageResponse(BaseModel):
    """A product image associated with a named viewing angle."""

    angle: ProductImageAngle
    url: str


class ProductResponse(BaseModel):
    """Product serialization model."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    reference: str
    name: str
    unit_price: Decimal | None
    quantity: int
    available_colors: list[str]
    available_sizes: list[str]
    description: str | None
    image_url: str | None = None
    images: list[ProductImageResponse] = Field(default_factory=list)
    is_active: bool
    order_type: ProductOrderType
    is_customizable: bool
    customization_opens_at: date | None
    created_at: datetime
    updated_at: datetime


ProductSortField = Literal["created_at", "unit_price", "name", "quantity"]
SortDirection = Literal["asc", "desc"]
