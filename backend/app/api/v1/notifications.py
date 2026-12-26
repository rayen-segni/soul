"""Browser push subscription endpoints."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Response, status
from psycopg import AsyncConnection

from app.core.config import get_settings
from app.core.dependencies import require_admin
from app.core.exceptions import ServiceUnavailableError
from app.db.connection import get_db_connection
from app.schemas.notifications import PushPublicKeyResponse, PushSubscriptionRequest
from app.services.push_notification_service import PushNotificationService

router = APIRouter(prefix="/notifications", tags=["Notifications"])
_push_service = PushNotificationService()


@router.get(
    "/push/public-key",
    response_model=PushPublicKeyResponse,
    summary="Get the public browser push key",
)
async def get_push_public_key() -> PushPublicKeyResponse:
    return PushPublicKeyResponse(public_key=get_settings().web_push_vapid_public_key)


@router.post(
    "/push/subscriptions",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Register an admin browser for push alerts",
)
async def register_admin_push_subscription(
    payload: PushSubscriptionRequest,
    current_admin: dict[str, Any] = Depends(require_admin),
    conn: AsyncConnection[dict[str, Any]] = Depends(get_db_connection),
) -> Response:
    if not _push_service.enabled:
        raise ServiceUnavailableError("Browser push notifications are not configured.")

    async with conn.transaction():
        await _push_service.register_subscription(
            conn,
            payload,
            user_id=current_admin["id"],
            phone=None,
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
