"""Send browser push notifications for waitlist and admin events."""

from __future__ import annotations

import asyncio
import json
import logging
from typing import Any
from uuid import UUID

import aiohttp
from psycopg import AsyncConnection
from psycopg import Error as PsycopgError
from pywebpush import WebPushException, webpush_async

from app.core.config import Settings, get_settings
from app.repositories.push_subscription_repository import PushSubscriptionRepository
from app.schemas.notifications import PushSubscriptionRequest

logger = logging.getLogger(__name__)


class PushNotificationService:
    """Register browser endpoints and deliver push events."""

    def __init__(
        self,
        repository: PushSubscriptionRepository | None = None,
        settings: Settings | None = None,
    ) -> None:
        self.repository = repository or PushSubscriptionRepository()
        self.settings = settings or get_settings()

    @property
    def enabled(self) -> bool:
        return bool(
            self.settings.web_push_vapid_public_key
            and self.settings.web_push_vapid_private_key_file
        )

    async def register_subscription(
        self,
        conn: AsyncConnection[dict[str, Any]],
        subscription: PushSubscriptionRequest,
        *,
        user_id: UUID | None,
        phone: str | None,
    ) -> None:
        await self.repository.upsert(
            conn,
            subscription,
            user_id=user_id,
            phone=phone,
        )

    async def notify_admins(
        self,
        conn: AsyncConnection[dict[str, Any]],
        *,
        title: str,
        body: str,
        url: str = "/admin",
    ) -> None:
        if not self.enabled:
            logger.warning("Browser push notifications were not sent: VAPID keys are not set.")
            return
        try:
            async with conn.transaction():
                subscriptions = await self.repository.list_for_admins(conn)
        except PsycopgError as exc:
            logger.error("Could not load admin browser subscriptions: %s", type(exc).__name__)
            return
        await self._send(conn, subscriptions, title=title, body=body, url=url)

    async def notify_waitlist_product_available(
        self,
        conn: AsyncConnection[dict[str, Any]],
        *,
        product_id: UUID,
        product_name: str,
        order_type: str,
    ) -> None:
        if not self.enabled:
            logger.warning("Browser push notifications were not sent: VAPID keys are not set.")
            return
        try:
            async with conn.transaction():
                subscriptions = await self.repository.list_for_waitlist_product(conn, product_id)
        except PsycopgError as exc:
            logger.error("Could not load waitlist browser subscriptions: %s", type(exc).__name__)
            return
        action = "pre-order" if order_type == "PRE_ORDER" else "order"
        await self._send(
            conn,
            subscriptions,
            title=f"{product_name} is now available",
            body=f"You can now place your {action}.",
            url=f"/products/{product_id}",
        )

    async def _send(
        self,
        conn: AsyncConnection[dict[str, Any]],
        subscriptions: list[dict[str, str]],
        *,
        title: str,
        body: str,
        url: str,
    ) -> None:
        if not subscriptions:
            return

        payload = json.dumps({"title": title, "body": body, "url": url})
        results = await asyncio.gather(
            *(self._send_one(subscription, payload) for subscription in subscriptions),
        )
        expired_endpoints: list[str] = []
        for subscription, result in zip(subscriptions, results, strict=True):
            if isinstance(result, WebPushException):
                if result.status_code in {404, 410}:
                    expired_endpoints.append(subscription["endpoint"])
                logger.error(
                    "Browser push delivery failed (status=%s): %s",
                    result.status_code,
                    result,
                )
            elif isinstance(result, (aiohttp.ClientError, TimeoutError)):
                logger.error("Browser push delivery failed: %s", result)
        if expired_endpoints:
            try:
                async with conn.transaction():
                    for endpoint in expired_endpoints:
                        await self.repository.delete_by_endpoint(conn, endpoint)
            except PsycopgError as exc:
                logger.error(
                    "Could not remove expired browser subscriptions: %s",
                    type(exc).__name__,
                )

    async def _send_one(
        self, subscription: dict[str, str], payload: str
    ) -> WebPushException | aiohttp.ClientError | TimeoutError | None:
        try:
            await webpush_async(
                subscription_info={
                    "endpoint": subscription["endpoint"],
                    "keys": {
                        "p256dh": subscription["p256dh"],
                        "auth": subscription["auth"],
                    },
                },
                data=payload,
                vapid_private_key=str(self.settings.web_push_vapid_private_key_file),
                vapid_claims={"sub": self.settings.web_push_vapid_subject},
                timeout=10,
            )
        except (WebPushException, aiohttp.ClientError, TimeoutError) as exc:
            return exc
        return None
