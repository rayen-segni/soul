"""Application domain exceptions and global FastAPI exception handlers."""

from __future__ import annotations

import logging

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from psycopg import Error as PsycopgError

logger = logging.getLogger(__name__)


class AppError(Exception):
    """Base application exception mapped to a clean HTTP JSON response."""

    def __init__(
        self,
        detail: str,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        code: str = "app_error",
        headers: dict[str, str] | None = None,
    ) -> None:
        self.detail = detail
        self.status_code = status_code
        self.code = code
        self.headers = headers
        super().__init__(detail)


class BadRequestError(AppError):
    def __init__(self, detail: str, code: str = "bad_request") -> None:
        super().__init__(detail=detail, status_code=status.HTTP_400_BAD_REQUEST, code=code)


class UnauthorizedError(AppError):
    def __init__(
        self,
        detail: str = "Could not validate credentials",
        code: str = "unauthorized",
    ) -> None:
        super().__init__(
            detail=detail,
            status_code=status.HTTP_401_UNAUTHORIZED,
            code=code,
            headers={"WWW-Authenticate": "Bearer"},
        )


class ForbiddenError(AppError):
    def __init__(self, detail: str = "Insufficient permissions", code: str = "forbidden") -> None:
        super().__init__(detail=detail, status_code=status.HTTP_403_FORBIDDEN, code=code)


class NotFoundError(AppError):
    def __init__(self, detail: str = "Resource not found", code: str = "not_found") -> None:
        super().__init__(detail=detail, status_code=status.HTTP_404_NOT_FOUND, code=code)


class ConflictError(AppError):
    def __init__(self, detail: str = "Resource conflict", code: str = "conflict") -> None:
        super().__init__(detail=detail, status_code=status.HTTP_409_CONFLICT, code=code)


class ServiceUnavailableError(AppError):
    def __init__(self, detail: str, code: str = "service_unavailable") -> None:
        super().__init__(
            detail=detail,
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            code=code,
        )


def register_exception_handlers(app: FastAPI) -> None:
    """Register safe, consistent exception handlers on the FastAPI app."""

    @app.exception_handler(AppError)
    async def handle_app_error(_request: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail, "code": exc.code},
            headers=exc.headers,
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        errors = []
        for err in exc.errors():
            sanitized = {k: v for k, v in err.items() if k != "input"}
            if "ctx" in sanitized and isinstance(sanitized["ctx"], dict):
                sanitized["ctx"] = {k: str(v) for k, v in sanitized["ctx"].items()}
            errors.append(sanitized)
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            content={"detail": "Validation error", "code": "validation_error", "errors": errors},
        )

    @app.exception_handler(PsycopgError)
    async def handle_psycopg_error(_request: Request, exc: PsycopgError) -> JSONResponse:
        logger.error("Database error occurred: %s", type(exc).__name__)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "Internal server error", "code": "internal_error"},
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(_request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unexpected unhandled error: %s", type(exc).__name__)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "Internal server error", "code": "internal_error"},
        )
