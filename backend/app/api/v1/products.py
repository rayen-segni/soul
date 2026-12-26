"""Product catalog endpoints for public browsing and admin CRUD."""

from __future__ import annotations

from decimal import Decimal
from typing import Any
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    Query,
    Request,
    Response,
    UploadFile,
    status,
)
from fastapi.exceptions import RequestValidationError
from psycopg import AsyncConnection
from pydantic import ValidationError

from app.core.dependencies import get_optional_current_user, require_admin
from app.db.connection import get_db_connection
from app.schemas.common import ErrorResponse, PaginatedResponse
from app.schemas.product import (
    ProductCreateRequest,
    ProductResponse,
    ProductSortField,
    ProductUpdateRequest,
    SortDirection,
)
from app.services.product_service import ProductService

router = APIRouter(prefix="/products", tags=["Products"])
_product_service = ProductService()


@router.post(
    "",
    response_model=ProductResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a product (Admin only)",
    description="Creates a new clothing product in the catalog.",
    responses={
        401: {"model": ErrorResponse, "description": "Unauthenticated"},
        403: {"model": ErrorResponse, "description": "Admin role required"},
        409: {"model": ErrorResponse, "description": "Product reference already exists"},
    },
)
async def create_product(
    payload: ProductCreateRequest,
    _admin: dict[str, Any] = Depends(require_admin),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> ProductResponse:
    return await _product_service.create_product(conn, payload)


@router.get(
    "",
    response_model=PaginatedResponse[ProductResponse],
    status_code=status.HTTP_200_OK,
    summary="List and search products",
    description=(
        "Public endpoint to browse, search, filter, sort, and paginate products. "
        "Only active products are visible unless an ADMIN sets `include_inactive=true`."
    ),
    responses={
        400: {"model": ErrorResponse, "description": "Invalid price range"},
        403: {"model": ErrorResponse, "description": "Non-admin requested inactive products"},
    },
)
async def list_products(
    search: str | None = Query(
        default=None, description="Search by product name, reference, or description"
    ),
    reference: str | None = Query(
        default=None, description="Exact reference match (case-insensitive)"
    ),
    min_price: Decimal | None = Query(default=None, ge=0, description="Minimum unit price"),
    max_price: Decimal | None = Query(default=None, ge=0, description="Maximum unit price"),
    color: str | None = Query(default=None, description="Filter by available color"),
    size: str | None = Query(default=None, description="Filter by available size"),
    include_inactive: bool = Query(
        default=False, description="Include inactive products (Admin only)"
    ),
    sort_by: ProductSortField = Query(default="created_at", description="Sort column"),
    sort_order: SortDirection = Query(default="desc", description="Sort direction"),
    page: int = Query(default=1, ge=1, description="Page number (1-indexed)"),
    page_size: int = Query(default=20, ge=1, le=100, description="Items per page"),
    current_user: dict[str, Any] | None = Depends(get_optional_current_user),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> PaginatedResponse[ProductResponse]:
    return await _product_service.list_products(
        conn,
        current_user=current_user,
        search=search,
        reference=reference,
        min_price=min_price,
        max_price=max_price,
        color=color,
        size=size,
        include_inactive=include_inactive,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/{product_id}",
    response_model=ProductResponse,
    status_code=status.HTTP_200_OK,
    summary="Get a product by ID",
    description="Returns product details. Inactive products are only visible to administrators.",
    responses={
        404: {"model": ErrorResponse, "description": "Product not found"},
    },
)
async def get_product(
    product_id: UUID,
    current_user: dict[str, Any] | None = Depends(get_optional_current_user),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> ProductResponse:
    return await _product_service.get_product(conn, product_id, current_user=current_user)


async def _save_product_with_images(
    *,
    product_data: str,
    images: list[UploadFile],
    angles: list[str],
    removed_angles: list[str],
    product_id: UUID | None,
    request: Request,
    conn: AsyncConnection[dict[str, Any]],
) -> ProductResponse:
    if len(images) != len(angles):
        raise RequestValidationError(
            [
                {
                    "type": "value_error",
                    "loc": ("body", "angles"),
                    "msg": "Match every image with an angle",
                }
            ]
        )
    if len(images) > 6:
        raise RequestValidationError(
            [
                {
                    "type": "value_error",
                    "loc": ("body", "images"),
                    "msg": "At most six images are allowed",
                }
            ]
        )
    if len(set(angles)) != len(angles):
        raise RequestValidationError(
            [
                {
                    "type": "value_error",
                    "loc": ("body", "angles"),
                    "msg": "Image angles must be unique",
                }
            ]
        )

    try:
        payload = (
            ProductCreateRequest.model_validate_json(product_data)
            if product_id is None
            else ProductUpdateRequest.model_validate_json(product_data)
        )
    except ValidationError as exc:
        raise RequestValidationError(exc.errors()) from exc

    settings = request.app.state.settings
    return await _product_service.save_product_with_images(
        conn,
        payload,
        product_id=product_id,
        uploads=dict(zip(angles, images, strict=True)),
        removed_angles=removed_angles,
        pictures_dir=request.app.state.pictures_dir,
        max_size_bytes=settings.max_picture_size_bytes,
    )


@router.post(
    "/with-images",
    response_model=ProductResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a product with required front and back images (Admin only)",
)
async def create_product_with_images(
    request: Request,
    product_data: str = Form(..., description="JSON ProductCreateRequest"),
    images: list[UploadFile] = File(default=[]),
    angles: list[str] = Form(default=[]),
    _admin: dict[str, Any] = Depends(require_admin),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> ProductResponse:
    return await _save_product_with_images(
        product_data=product_data,
        images=images,
        angles=angles,
        removed_angles=[],
        product_id=None,
        request=request,
        conn=conn,
    )


@router.patch(
    "/{product_id}/with-images",
    response_model=ProductResponse,
    summary="Update a product and its viewing-angle images (Admin only)",
)
async def update_product_with_images(
    product_id: UUID,
    request: Request,
    product_data: str = Form(..., description="JSON ProductUpdateRequest"),
    images: list[UploadFile] = File(default=[]),
    angles: list[str] = Form(default=[]),
    removed_angles: list[str] = Form(default=[]),
    _admin: dict[str, Any] = Depends(require_admin),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> ProductResponse:
    return await _save_product_with_images(
        product_data=product_data,
        images=images,
        angles=angles,
        removed_angles=removed_angles,
        product_id=product_id,
        request=request,
        conn=conn,
    )


@router.patch(
    "/{product_id}",
    response_model=ProductResponse,
    status_code=status.HTTP_200_OK,
    summary="Update a product (Admin only)",
    description=(
        "Partially updates product attributes such as price, stock quantity, "
        "colors, sizes, or active state."
    ),
    responses={
        401: {"model": ErrorResponse, "description": "Unauthenticated"},
        403: {"model": ErrorResponse, "description": "Admin role required"},
        404: {"model": ErrorResponse, "description": "Product not found"},
        409: {"model": ErrorResponse, "description": "Reference conflict"},
    },
)
async def update_product(
    product_id: UUID,
    payload: ProductUpdateRequest,
    request: Request,
    _admin: dict[str, Any] = Depends(require_admin),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> ProductResponse:
    return await _product_service.update_product(
        conn,
        product_id,
        payload,
        pictures_dir=request.app.state.pictures_dir,
    )


@router.post(
    "/{product_id}/picture",
    response_model=ProductResponse,
    status_code=status.HTTP_200_OK,
    summary="Upload or replace a product picture (Admin only)",
    description=(
        "Uploads an image file (JPEG, PNG, WEBP, or GIF) for the product, stores it in "
        "the backend `pcitures` folder, and updates the product's `image_url`."
    ),
    responses={
        400: {"model": ErrorResponse, "description": "Invalid or empty image file"},
        401: {"model": ErrorResponse, "description": "Unauthenticated"},
        403: {"model": ErrorResponse, "description": "Admin role required"},
        404: {"model": ErrorResponse, "description": "Product not found"},
        413: {"model": ErrorResponse, "description": "Image exceeds maximum allowed size"},
    },
)
async def upload_product_picture(
    product_id: UUID,
    request: Request,
    file: UploadFile = File(..., description="Image file (JPEG, PNG, WEBP, or GIF)"),
    _admin: dict[str, Any] = Depends(require_admin),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> ProductResponse:
    settings = request.app.state.settings
    return await _product_service.upload_product_picture(
        conn,
        product_id,
        file,
        pictures_dir=request.app.state.pictures_dir,
        max_size_bytes=settings.max_picture_size_bytes,
    )


@router.delete(
    "/{product_id}/picture",
    response_model=ProductResponse,
    status_code=status.HTTP_200_OK,
    summary="Remove a product picture (Admin only)",
    description="Clears the product's `image_url` and deletes the stored file from `pcitures`.",
    responses={
        401: {"model": ErrorResponse, "description": "Unauthenticated"},
        403: {"model": ErrorResponse, "description": "Admin role required"},
        404: {"model": ErrorResponse, "description": "Product not found"},
    },
)
async def delete_product_picture(
    product_id: UUID,
    request: Request,
    _admin: dict[str, Any] = Depends(require_admin),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> ProductResponse:
    return await _product_service.delete_product_picture(
        conn,
        product_id,
        pictures_dir=request.app.state.pictures_dir,
    )


@router.delete(
    "/{product_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a product (Admin only)",
    description=(
        "Deletes a product if it has no associated orders. Products with existing orders "
        "return `409 Conflict` and should be deactivated via `PATCH` instead."
    ),
    responses={
        401: {"model": ErrorResponse, "description": "Unauthenticated"},
        403: {"model": ErrorResponse, "description": "Admin role required"},
        404: {"model": ErrorResponse, "description": "Product not found"},
        409: {"model": ErrorResponse, "description": "Product is referenced by existing orders"},
    },
)
async def delete_product(
    product_id: UUID,
    request: Request,
    _admin: dict[str, Any] = Depends(require_admin),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> Response:
    await _product_service.delete_product(
        conn,
        product_id,
        pictures_dir=request.app.state.pictures_dir,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
