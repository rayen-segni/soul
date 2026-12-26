"""Shared enums and generic response schemas."""

from __future__ import annotations

from enum import StrEnum

from pydantic import BaseModel, Field


class UserRole(StrEnum):
    """Authenticated user roles stored in the database."""

    ADMIN = "ADMIN"
    USER = "USER"


class OrderStatus(StrEnum):
    """Lifecycle states for preorder records."""

    PENDING = "PENDING"
    CONFIRMED = "CONFIRMED"
    CANCELLED = "CANCELLED"
    COMPLETED = "COMPLETED"


class ProductOrderType(StrEnum):
    """Available customer actions for a catalog product."""

    PRE_ORDER = "PRE_ORDER"
    WAITLIST = "WAITLIST"
    ORDER = "ORDER"


class PaginatedResponse[T](BaseModel):
    """Standard paginated collection envelope."""

    items: list[T]
    total: int = Field(..., ge=0)
    page: int = Field(..., ge=1)
    page_size: int = Field(..., ge=1)
    pages: int = Field(..., ge=0)


class ErrorResponse(BaseModel):
    """Standard error payload returned for domain and HTTP errors."""

    detail: str
    code: str
