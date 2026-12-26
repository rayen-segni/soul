"""FastAPI application entrypoint, lifespan management, middleware, and health checks."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.router import api_v1_router
from app.core.config import Settings, get_settings
from app.core.exceptions import register_exception_handlers
from app.db.connection import create_db_pool
from app.utils.picture_storage import PICTURES_URL_PREFIX

TAGS_METADATA = [
    {
        "name": "Health",
        "description": "Service and database readiness checks.",
    },
    {
        "name": "Authentication",
        "description": "Customer registration, JWT login, and current user inspection.",
    },
    {
        "name": "Users",
        "description": "Account management (Admin full CRUD, User self-service).",
    },
    {
        "name": "Products",
        "description": "Clothing catalog browsing, search/filtering, and Admin CRUD.",
    },
    {
        "name": "Orders",
        "description": (
            "Preorder submission (authenticated and guest), tracking, and "
            "Admin lifecycle management."
        ),
    },
    {
        "name": "Waitlist",
        "description": "Public customer signups and administrator-only waitlist entries.",
    },
    {
        "name": "Notifications",
        "description": "Browser push subscriptions and event notifications.",
    },
    {
        "name": "Feedbacks",
        "description": "Customer and anonymous feedback submissions and moderation.",
    },
]


def create_app(settings: Settings | None = None) -> FastAPI:
    """Application factory creating a configured FastAPI instance."""
    resolved_settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(application: FastAPI) -> AsyncIterator[None]:
        pool = create_db_pool(resolved_settings)
        await pool.open(wait=True)
        application.state.db_pool = pool
        try:
            yield
        finally:
            await pool.close()

    application = FastAPI(
        title=resolved_settings.app_name,
        version="0.1.0",
        description=(
            "Production REST API backend for the Soul startup clothing brand preorder "
            "platform.\n\n## Authentication\n"
            "Obtain a JWT via `POST /api/v1/auth/login` and pass it in the "
            "`Authorization` header:\n`Authorization: Bearer <access_token>`"
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        openapi_tags=TAGS_METADATA,
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=resolved_settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    resolved_settings.pictures_dir.mkdir(parents=True, exist_ok=True)
    application.state.settings = resolved_settings
    application.state.pictures_dir = resolved_settings.pictures_dir

    register_exception_handlers(application)
    application.include_router(api_v1_router, prefix=resolved_settings.api_v1_prefix)
    application.mount(
        PICTURES_URL_PREFIX,
        StaticFiles(directory=str(resolved_settings.pictures_dir)),
        name="pcitures",
    )

    @application.get(
        "/health",
        tags=["Health"],
        status_code=status.HTTP_200_OK,
        summary="Health and database readiness check",
    )
    async def health_check(request: Request) -> dict[str, Any]:
        async with request.app.state.db_pool.connection() as conn, conn.cursor() as cur:
            await cur.execute("SELECT 1 AS ok;")
            row = await cur.fetchone()
        return {"status": "healthy", "database": "ok" if row and row["ok"] == 1 else "unknown"}

    return application


app = create_app()
