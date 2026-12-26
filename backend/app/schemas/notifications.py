"""Browser push API schemas."""

from __future__ import annotations

from urllib.parse import urlsplit

from pydantic import BaseModel, ConfigDict, Field, field_validator


class PushSubscriptionKeys(BaseModel):
    """Browser-generated encryption keys for a Web Push subscription."""

    model_config = ConfigDict(extra="forbid")

    p256dh: str = Field(..., min_length=1, max_length=256)
    auth: str = Field(..., min_length=1, max_length=256)


class PushSubscriptionRequest(BaseModel):
    """Browser push endpoint and encryption keys."""

    model_config = ConfigDict(extra="forbid")

    endpoint: str = Field(..., min_length=8, max_length=2048)
    keys: PushSubscriptionKeys

    @field_validator("endpoint")
    @classmethod
    def check_endpoint(cls, value: str) -> str:
        parsed = urlsplit(value)
        host = (parsed.hostname or "").lower().rstrip(".")
        supported_hosts = {
            "fcm.googleapis.com",
            "android.googleapis.com",
            "push.services.mozilla.com",
            "updates.push.services.mozilla.com",
            "web.push.apple.com",
        }
        if (
            parsed.scheme != "https"
            or not parsed.netloc
            or parsed.username is not None
            or parsed.password is not None
            or parsed.port not in (None, 443)
            or not (
                host in supported_hosts
                or host == "notify.windows.com"
                or host.endswith(".notify.windows.com")
            )
        ):
            raise ValueError("Push endpoint must use a supported browser push service")
        return value


class PushPublicKeyResponse(BaseModel):
    """Public VAPID key clients need to create push subscriptions."""

    public_key: str | None
