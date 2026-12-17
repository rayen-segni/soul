"""Reusable domain input normalization and validation helpers."""

from __future__ import annotations

import re

PHONE_CLEAN_RE = re.compile(r"[\s\-().]+")
PHONE_VALID_RE = re.compile(r"^\+?[0-9]{8,15}$")


def normalize_and_validate_phone(phone: str) -> str:
    """Normalize formatting characters and validate phone number length/digits."""
    cleaned = PHONE_CLEAN_RE.sub("", phone.strip())
    if not PHONE_VALID_RE.match(cleaned):
        raise ValueError(
            "Phone number must contain 8 to 15 digits and may optionally start with '+'."
        )
    return cleaned


def validate_non_empty_text(value: str, field_name: str, max_length: int | None = None) -> str:
    """Strip whitespace and ensure a text field is non-empty and within length bounds."""
    stripped = value.strip()
    if not stripped:
        raise ValueError(f"{field_name} cannot be empty or whitespace.")
    if max_length is not None and len(stripped) > max_length:
        raise ValueError(f"{field_name} cannot exceed {max_length} characters.")
    return stripped


def normalize_string_list(values: list[str], field_name: str) -> list[str]:
    """Validate and deduplicate (case-insensitively) a non-empty list of strings."""
    if not values:
        raise ValueError(f"{field_name} must contain at least one value.")
    seen: set[str] = set()
    normalized: list[str] = []
    for raw in values:
        cleaned = raw.strip()
        if not cleaned:
            raise ValueError(f"{field_name} cannot contain empty values.")
        key = cleaned.casefold()
        if key not in seen:
            seen.add(key)
            normalized.append(cleaned)
    return normalized
