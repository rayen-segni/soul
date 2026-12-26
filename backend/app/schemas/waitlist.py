"""Waitlist signup and administration schemas."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.notifications import PushSubscriptionRequest
from app.utils.validators import normalize_and_validate_phone, validate_non_empty_text


class WaitlistEntryCreateRequest(BaseModel):
    """Customer contact information for joining a product waitlist."""

    model_config = ConfigDict(extra="forbid")

    product_id: UUID
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    phone: str = Field(..., min_length=8, max_length=32)
    selected_color: str | None = Field(default=None, max_length=64)
    selected_size: str | None = Field(default=None, max_length=32)
    push_subscription: PushSubscriptionRequest | None = None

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

    @field_validator("selected_color")
    @classmethod
    def check_selected_color(cls, value: str | None) -> str | None:
        return validate_non_empty_text(value, "selected_color", 64) if value is not None else None

    @field_validator("selected_size")
    @classmethod
    def check_selected_size(cls, value: str | None) -> str | None:
        return validate_non_empty_text(value, "selected_size", 32) if value is not None else None


class WaitlistEntryResponse(BaseModel):
    """Waitlist entry visible only to administrators."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    product_id: UUID
    product_name: str
    product_reference: str
    user_id: UUID | None
    first_name: str
    last_name: str
    phone: str
    delivery_number: str
    selected_color: str | None
    selected_size: str | None
    created_at: datetime
