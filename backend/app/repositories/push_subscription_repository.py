"""Persistence for browser push subscriptions."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from psycopg import AsyncConnection

from app.schemas.notifications import PushSubscriptionRequest


class PushSubscriptionRepository:
    """Read and write browser push endpoints."""

    async def upsert(
        self,
        conn: AsyncConnection[dict[str, Any]],
        subscription: PushSubscriptionRequest,
        *,
        user_id: UUID | None,
        phone: str | None,
    ) -> None:
        async with conn.cursor() as cur:
            await cur.execute(
                """
                INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
                VALUES (%s, %s, %s, %s)
                ON CONFLICT (endpoint) DO UPDATE
                SET user_id = COALESCE(EXCLUDED.user_id, push_subscriptions.user_id),
                    p256dh = EXCLUDED.p256dh,
                    auth = EXCLUDED.auth,
                    updated_at = NOW()
                RETURNING id;
                """,
                (
                    user_id,
                    subscription.endpoint,
                    subscription.keys.p256dh,
                    subscription.keys.auth,
                ),
            )
            row = await cur.fetchone()
            assert row is not None
            if phone is not None:
                await cur.execute(
                    """
                    INSERT INTO push_subscription_phones (subscription_id, phone)
                    VALUES (%s, %s)
                    ON CONFLICT (subscription_id, phone) DO NOTHING;
                    """,
                    (row["id"], phone),
                )

    async def list_for_admins(self, conn: AsyncConnection[dict[str, Any]]) -> list[dict[str, str]]:
        async with conn.cursor() as cur:
            await cur.execute(
                """
                SELECT DISTINCT ps.endpoint, ps.p256dh, ps.auth
                FROM push_subscriptions AS ps
                JOIN users AS u ON u.id = ps.user_id
                WHERE u.role = 'ADMIN' AND u.is_active = TRUE;
                """
            )
            rows = await cur.fetchall()
            return [dict(row) for row in rows]

    async def list_for_waitlist_product(
        self,
        conn: AsyncConnection[dict[str, Any]],
        product_id: UUID,
    ) -> list[dict[str, str]]:
        async with conn.cursor() as cur:
            await cur.execute(
                """
                SELECT DISTINCT ps.endpoint, ps.p256dh, ps.auth
                FROM push_subscriptions AS ps
                JOIN push_subscription_phones AS psp
                  ON psp.subscription_id = ps.id
                JOIN waitlist_entries AS w
                  ON psp.phone = COALESCE(w.delivery_number, w.phone)
                WHERE w.product_id = %s;
                """,
                (product_id,),
            )
            rows = await cur.fetchall()
            return [dict(row) for row in rows]

    async def delete_by_endpoint(
        self,
        conn: AsyncConnection[dict[str, Any]],
        endpoint: str,
    ) -> None:
        async with conn.cursor() as cur:
            await cur.execute(
                "DELETE FROM push_subscriptions WHERE endpoint = %s;",
                (endpoint,),
            )
