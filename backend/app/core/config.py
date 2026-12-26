"""Application configuration loaded from environment variables via Pydantic Settings."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Typed application settings loaded from `.env` and OS environment variables."""

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_env: Literal["development", "testing", "production"] = "development"
    app_name: str = "Soul Clothing Brand API"
    api_v1_prefix: str = "/api/v1"

    database_url: str = Field(..., min_length=1)
    test_database_url: str | None = None

    db_pool_min_size: int = Field(default=2, ge=1, le=50)
    db_pool_max_size: int = Field(default=10, ge=1, le=100)
    db_pool_timeout: float = Field(default=30.0, gt=0)

    jwt_secret_key: str = Field(..., min_length=16)
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = Field(default=60, ge=1, le=10080)

    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:3000"])

    pictures_dir: Path = Field(default_factory=lambda: BACKEND_DIR / "pcitures")
    max_picture_size_bytes: int = Field(default=5 * 1024 * 1024, ge=1024)

    web_push_vapid_public_key: str | None = None
    web_push_vapid_private_key_file: Path | None = None
    web_push_vapid_subject: str = "mailto:admin@example.com"

    @model_validator(mode="after")
    def validate_web_push_settings(self) -> Settings:
        if bool(self.web_push_vapid_public_key) != bool(self.web_push_vapid_private_key_file):
            raise ValueError(
                "WEB_PUSH_VAPID_PUBLIC_KEY and WEB_PUSH_VAPID_PRIVATE_KEY_FILE "
                "must be configured together"
            )
        if (
            self.web_push_vapid_private_key_file is not None
            and not self.web_push_vapid_private_key_file.is_file()
        ):
            raise ValueError("WEB_PUSH_VAPID_PRIVATE_KEY_FILE must point to an existing file")
        return self

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: object) -> list[str]:
        if isinstance(value, list):
            return [str(item).strip() for item in value if str(item).strip()]
        if isinstance(value, str):
            raw = value.strip()
            if not raw:
                return []
            if raw.startswith("["):
                parsed = json.loads(raw)
                if isinstance(parsed, list):
                    return [str(item).strip() for item in parsed if str(item).strip()]
            return [item.strip() for item in raw.split(",") if item.strip()]
        raise ValueError("CORS_ORIGINS must be a list or comma-separated string")

    @field_validator("jwt_secret_key")
    @classmethod
    def validate_jwt_secret_key(cls, value: str, info) -> str:
        app_env = info.data.get("app_env", "development")
        if app_env == "production" and (len(value) < 32 or "replace_with" in value):
            raise ValueError(
                "JWT_SECRET_KEY must be a secure random string of at least 32 characters "
                "in production"
            )
        return value


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
