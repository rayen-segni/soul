"""Validation helpers for product variant selections."""

from __future__ import annotations

from app.core.exceptions import BadRequestError


def match_available_option(
    requested: str | None,
    available: list[str],
    option_name: str,
) -> str | None:
    """Validate an optional selection and return its canonical product value."""
    if requested is None:
        return None
    lookup = {item.casefold(): item for item in available}
    canonical = lookup.get(requested.strip().casefold())
    if canonical is None:
        raise BadRequestError(
            f"Selected {option_name} '{requested}' is not available for this product."
        )
    return canonical
