"""Browser push notification event and subscription tests."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any
from unittest.mock import AsyncMock

import httpx
import pytest
from psycopg import AsyncConnection
from pydantic import ValidationError

from app.api.v1 import orders as orders_api
from app.api.v1 import products as products_api
from app.api.v1 import waitlist as waitlist_api
from app.core.config import Settings
from app.schemas.notifications import PushSubscriptionRequest
from app.services.product_service import ProductService
from app.services.push_notification_service import PushNotificationService


async def test_guest_waitlist_push_subscription_is_notified_when_product_opens(
    client: httpx.AsyncClient,
    admin_headers: dict[str, str],
    db_conn: AsyncConnection[dict[str, Any]],
    test_settings: Settings,
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    private_key = tmp_path / "vapid-private.pem"
    private_key.write_text("not used by the mocked sender", encoding="utf-8")
    push_service = PushNotificationService(
        settings=test_settings.model_copy(
            update={
                "web_push_vapid_public_key": "test-public-key",
                "web_push_vapid_private_key_file": private_key,
            }
        )
    )
    sent_notifications: list[tuple[dict[str, str], str]] = []

    async def capture_push(subscription: dict[str, str], payload: str) -> None:
        sent_notifications.append((subscription, payload))

    monkeypatch.setattr(push_service, "_send_one", capture_push)
    monkeypatch.setattr(
        products_api,
        "_product_service",
        ProductService(push_notification_service=push_service),
    )
    monkeypatch.setattr(
        waitlist_api._waitlist_service.push_service,
        "notify_admins",
        AsyncMock(),
    )

    product_response = await client.post(
        "/api/v1/products",
        headers=admin_headers,
        json={
            "reference": "SOUL-PUSH-001",
            "name": "Push Test Hoodie",
            "unit_price": "100.00",
            "quantity": 4,
            "available_colors": ["Black"],
            "available_sizes": ["M"],
            "order_type": "WAITLIST",
        },
    )
    assert product_response.status_code == 201
    product_id = product_response.json()["id"]

    waitlist_response = await client.post(
        "/api/v1/waitlist",
        json={
            "product_id": product_id,
            "first_name": "Guest",
            "last_name": "Customer",
            "phone": "+21625550001",
            "push_subscription": {
                "endpoint": "https://fcm.googleapis.com/fcm/send/test-endpoint",
                "keys": {"p256dh": "test-p256dh", "auth": "test-auth"},
            },
        },
    )
    assert waitlist_response.status_code == 201
    stored = await db_conn.execute(
        """
        SELECT psp.phone
        FROM push_subscriptions AS ps
        JOIN push_subscription_phones AS psp ON psp.subscription_id = ps.id
        WHERE ps.endpoint = %s;
        """,
        ("https://fcm.googleapis.com/fcm/send/test-endpoint",),
    )
    assert (await stored.fetchone())["phone"] == "+21625550001"

    update_response = await client.patch(
        f"/api/v1/products/{product_id}",
        headers=admin_headers,
        json={"order_type": "PRE_ORDER"},
    )
    assert update_response.status_code == 200
    assert len(sent_notifications) == 1
    subscription, payload = sent_notifications[0]
    assert subscription["endpoint"] == "https://fcm.googleapis.com/fcm/send/test-endpoint"
    assert json.loads(payload) == {
        "title": "Push Test Hoodie is now available",
        "body": "You can now place your pre-order.",
        "url": f"/products/{product_id}",
    }


@pytest.mark.parametrize(
    "endpoint",
    ["http://fcm.googleapis.com/fcm/send/test", "https://example.com/push"],
)
def test_push_subscription_rejects_unsupported_endpoints(endpoint: str) -> None:
    with pytest.raises(ValidationError):
        PushSubscriptionRequest.model_validate(
            {
                "endpoint": endpoint,
                "keys": {"p256dh": "test-p256dh", "auth": "test-auth"},
            }
        )


async def test_waitlist_signup_notifies_admin_browsers(
    client: httpx.AsyncClient,
    admin_headers: dict[str, str],
    sample_product: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await client.patch(
        f"/api/v1/products/{sample_product['id']}",
        headers=admin_headers,
        json={"order_type": "WAITLIST"},
    )
    notify_admins = AsyncMock()
    monkeypatch.setattr(waitlist_api._waitlist_service.push_service, "notify_admins", notify_admins)

    response = await client.post(
        "/api/v1/waitlist",
        json={
            "product_id": str(sample_product["id"]),
            "first_name": "Guest",
            "last_name": "Customer",
            "phone": "+21625550002",
        },
    )

    assert response.status_code == 201
    notify_admins.assert_awaited_once()
    assert notify_admins.await_args.kwargs["title"] == "New waitlist signup"


@pytest.mark.parametrize(
    ("order_type", "expected_title"),
    [
        ("PRE_ORDER", "New preorder received"),
        ("ORDER", "New order received"),
    ],
)
async def test_order_submission_notifies_admin_browsers(
    client: httpx.AsyncClient,
    admin_headers: dict[str, str],
    sample_product: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
    order_type: str,
    expected_title: str,
) -> None:
    if order_type == "ORDER":
        await client.patch(
            f"/api/v1/products/{sample_product['id']}",
            headers=admin_headers,
            json={"order_type": order_type},
        )
    notify_admins = AsyncMock()
    monkeypatch.setattr(orders_api._order_service.push_service, "notify_admins", notify_admins)

    response = await client.post(
        "/api/v1/orders/guest",
        json={
            "product_id": str(sample_product["id"]),
            "quantity": 1,
            "customer": {
                "first_name": "Guest",
                "last_name": "Customer",
                "age": 25,
                "phone": "+21625550003",
                "delivery_address": "Test delivery address",
            },
        },
    )

    assert response.status_code == 201
    notify_admins.assert_awaited_once()
    assert notify_admins.await_args.kwargs["title"] == expected_title
