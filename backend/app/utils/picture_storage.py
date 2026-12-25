"""Local filesystem storage utilities for product pictures stored in `pcitures/`."""

from __future__ import annotations

import logging
import re
from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile

from app.core.exceptions import AppError, BadRequestError

logger = logging.getLogger(__name__)

PICTURES_URL_PREFIX = "/pcitures"

ALLOWED_CONTENT_TYPES: dict[str, str] = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
SAFE_FILENAME_RE = re.compile(r"^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp|gif)$", re.IGNORECASE)
_READ_CHUNK_SIZE = 64 * 1024


def _matches_image_signature(data: bytes, ext: str) -> bool:
    """Validate file magic bytes match the declared image format."""
    if ext in (".jpg", ".jpeg"):
        return data.startswith(b"\xff\xd8\xff")
    if ext == ".png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if ext == ".webp":
        return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    if ext == ".gif":
        return data.startswith((b"GIF87a", b"GIF89a"))
    return False


async def save_product_picture(
    upload: UploadFile,
    pictures_dir: Path,
    max_size_bytes: int,
) -> str:
    """Validate and save an uploaded product image into `pictures_dir`.

    Returns the public URL path (`/pcitures/<generated_filename>`).
    """
    content_type = (upload.content_type or "").split(";", 1)[0].strip().lower()
    canonical_ext = ALLOWED_CONTENT_TYPES.get(content_type)
    if canonical_ext is None:
        raise BadRequestError(
            "Unsupported image type. Allowed formats: JPEG, PNG, WEBP, GIF.",
            code="invalid_image_type",
        )

    chunks: list[bytes] = []
    total_size = 0
    while True:
        chunk = await upload.read(_READ_CHUNK_SIZE)
        if not chunk:
            break
        total_size += len(chunk)
        if total_size > max_size_bytes:
            max_mb = max_size_bytes / (1024 * 1024)
            raise AppError(
                detail=f"Image file is too large. Maximum allowed size is {max_mb:g} MB.",
                status_code=413,
                code="file_too_large",
            )
        chunks.append(chunk)

    if total_size == 0:
        raise BadRequestError("Uploaded image file is empty.", code="empty_file")

    data = b"".join(chunks)
    if not _matches_image_signature(data, canonical_ext):
        raise BadRequestError(
            "Uploaded file content does not match the declared image format.",
            code="invalid_image_content",
        )

    resolved_dir = pictures_dir.resolve()
    resolved_dir.mkdir(parents=True, exist_ok=True)

    filename = f"{uuid4().hex}{canonical_ext}"
    destination = (resolved_dir / filename).resolve()
    if destination.parent != resolved_dir:
        raise BadRequestError("Invalid destination path.", code="invalid_path")

    destination.write_bytes(data)
    return f"{PICTURES_URL_PREFIX}/{filename}"


def delete_product_picture_file(image_url: str | None, pictures_dir: Path) -> None:
    """Best-effort removal of a locally stored product image under `pictures_dir`."""
    if not image_url:
        return
    prefix = f"{PICTURES_URL_PREFIX}/"
    if not image_url.startswith(prefix):
        return

    filename = image_url[len(prefix) :]
    if not SAFE_FILENAME_RE.match(filename):
        return

    resolved_dir = pictures_dir.resolve()
    target = (resolved_dir / filename).resolve()
    if target.parent != resolved_dir:
        return

    try:
        if target.is_file():
            target.unlink()
    except OSError as exc:
        logger.warning("Failed to remove old product picture '%s': %s", filename, exc)


def is_valid_image_url(value: str) -> bool:
    """Validate an explicitly supplied `image_url` value."""
    stripped = value.strip()
    if not stripped or len(stripped) > 512:
        return False
    prefix = f"{PICTURES_URL_PREFIX}/"
    if stripped.startswith(prefix):
        filename = stripped[len(prefix) :]
        return bool(SAFE_FILENAME_RE.match(filename))
    return stripped.startswith(("https://", "http://"))
