"""Feedback schemas for customer reviews and anonymous submissions."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.utils.validators import validate_non_empty_text


class FeedbackCreateRequest(BaseModel):
    """Feedback creation payload for both authenticated users and anonymous guests."""

    model_config = ConfigDict(extra="forbid")

    product_id: UUID | None = Field(default=None)
    content: str = Field(
        ...,
        min_length=1,
        max_length=2000,
        examples=["Amazing fabric weight and super clean stitching."],
    )
    rating: int | None = Field(default=None, ge=1, le=5, examples=[5])

    @field_validator("content")
    @classmethod
    def check_content(cls, value: str) -> str:
        return validate_non_empty_text(value, "content", 2000)


class FeedbackUpdateRequest(BaseModel):
    """Partial feedback update payload."""

    model_config = ConfigDict(extra="forbid")

    content: str | None = Field(default=None, min_length=1, max_length=2000)
    rating: int | None = Field(default=None, ge=1, le=5)

    @field_validator("content")
    @classmethod
    def check_content(cls, value: str | None) -> str | None:
        return validate_non_empty_text(value, "content", 2000) if value is not None else None


class FeedbackResponse(BaseModel):
    """Public-safe feedback representation without exposing user PII."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID | None
    product_id: UUID | None
    content: str
    rating: int | None
    is_anonymous: bool
    created_at: datetime
    updated_at: datetime
