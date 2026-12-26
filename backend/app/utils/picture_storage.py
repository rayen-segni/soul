"""Local filesystem storage utilities for product pictures stored in `pcitures/`."""

from __future__ import annotations

import logging
import re
import shutil
from pathlib import Path
from uuid import UUID, uuid4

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

SAFE_FILENAME_RE = re.compile(r"^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp|gif)$", re.IGNORECASE)
SAFE_PRODUCT_FILENAME_RE = re.compile(
    r"^(front|back|left|right|detail|additional)-[a-f0-9]{32}\.(jpg|png|webp|gif)$"
)
PRODUCT_IMAGE_ANGLES = ("front", "back", "left", "right", "detail", "additional")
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


async def _read_valid_image(upload: UploadFile, max_size_bytes: int) -> tuple[bytes, str]:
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
    return data, canonical_ext


async def save_product_image(
    upload: UploadFile,
    pictures_dir: Path,
    product_id: UUID,
    angle: str,
    max_size_bytes: int,
) -> str:
    """Store one validated angle image beneath its stable product directory."""
    if angle not in PRODUCT_IMAGE_ANGLES:
        raise BadRequestError("Unsupported product image angle.", code="invalid_image_angle")

    data, extension = await _read_valid_image(upload, max_size_bytes)
    resolved_root = pictures_dir.resolve()
    product_dir = resolved_root / str(product_id)
    if product_dir.parent != resolved_root:
        raise BadRequestError("Invalid product image destination.", code="invalid_path")
    product_dir.mkdir(parents=True, exist_ok=True)
    product_dir = product_dir.resolve()
    if product_dir.parent != resolved_root:
        raise BadRequestError("Invalid product image destination.", code="invalid_path")

    filename = f"{angle}-{uuid4().hex}{extension}"
    destination = product_dir / filename
    try:
        destination.write_bytes(data)
    except OSError:
        try:
            destination.unlink(missing_ok=True)
        except OSError as cleanup_error:
            logger.warning(
                "Failed to clean up incomplete product image '%s': %s",
                destination,
                cleanup_error,
            )
        raise
    return f"{PICTURES_URL_PREFIX}/{product_id}/{filename}"


async def save_product_picture(
    upload: UploadFile,
    pictures_dir: Path,
    max_size_bytes: int,
) -> str:
    """Validate and save an uploaded product image into `pictures_dir`.

    Returns the public URL path (`/pcitures/<generated_filename>`).
    """
    data, canonical_ext = await _read_valid_image(upload, max_size_bytes)

    resolved_dir = pictures_dir.resolve()
    resolved_dir.mkdir(parents=True, exist_ok=True)

    filename = f"{uuid4().hex}{canonical_ext}"
    destination = (resolved_dir / filename).resolve()
    if destination.parent != resolved_dir:
        raise BadRequestError("Invalid destination path.", code="invalid_path")

    try:
        destination.write_bytes(data)
    except OSError:
        try:
            destination.unlink(missing_ok=True)
        except OSError as cleanup_error:
            logger.warning(
                "Failed to clean up incomplete product picture '%s': %s",
                destination,
                cleanup_error,
            )
        raise
    return f"{PICTURES_URL_PREFIX}/{filename}"


def delete_product_picture_file(image_url: str | None, pictures_dir: Path) -> None:
    """Best-effort removal of a locally stored product image under `pictures_dir`."""
    if not image_url:
        return
    prefix = f"{PICTURES_URL_PREFIX}/"
    if not image_url.startswith(prefix):
        return

    resolved_dir = pictures_dir.resolve()
    relative_path = image_url.removeprefix(prefix)
    parts = relative_path.split("/")
    if len(parts) == 1:
        if not SAFE_FILENAME_RE.fullmatch(parts[0]):
            return
        target = (resolved_dir / parts[0]).resolve()
        safe_target = target.parent == resolved_dir
    elif len(parts) == 2:
        try:
            product_id = str(UUID(parts[0]))
        except ValueError:
            return
        if product_id != parts[0] or not SAFE_PRODUCT_FILENAME_RE.fullmatch(parts[1]):
            return
        product_dir = (resolved_dir / product_id).resolve()
        target = (product_dir / parts[1]).resolve()
        safe_target = product_dir.parent == resolved_dir and target.parent == product_dir
    else:
        return

    if not safe_target:
        return

    try:
        if target.is_file():
            target.unlink()
    except OSError as exc:
        logger.warning("Failed to remove old product picture '%s': %s", relative_path, exc)


def delete_product_picture_directory(product_id: UUID, pictures_dir: Path) -> None:
    """Remove one product's UUID-scoped directory after its database row is deleted."""
    resolved_root = pictures_dir.resolve()
    product_dir = (resolved_root / str(product_id)).resolve()
    if product_dir.parent != resolved_root:
        return
    try:
        if product_dir.is_dir():
            shutil.rmtree(product_dir)
    except OSError as exc:
        logger.warning(
            "Failed to remove product picture directory '%s': %s",
            product_id,
            exc,
        )


def is_valid_image_url(value: str) -> bool:
    """Validate an explicitly supplied `image_url` value."""
    stripped = value.strip()
    if not stripped or len(stripped) > 512:
        return False
    prefix = f"{PICTURES_URL_PREFIX}/"
    if stripped.startswith(prefix):
        parts = stripped[len(prefix) :].split("/")
        if len(parts) == 1:
            return bool(SAFE_FILENAME_RE.fullmatch(parts[0]))
        if len(parts) == 2:
            try:
                product_id = str(UUID(parts[0]))
            except ValueError:
                return False
            return (
                product_id == parts[0]
                and SAFE_PRODUCT_FILENAME_RE.fullmatch(parts[1]) is not None
            )
        return False
    return stripped.startswith(("https://", "http://"))
