"""Store browser push subscriptions for waitlist customers and admins.

Revision ID: 0006_browser_push
Revises: 0005_delivery_numbers
Create Date: 2026-12-26
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0006_browser_push"
down_revision: str | None = "0005_delivery_numbers"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE push_subscriptions (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NULL REFERENCES users(id) ON DELETE CASCADE,
            endpoint VARCHAR(2048) NOT NULL UNIQUE,
            p256dh VARCHAR(256) NOT NULL,
            auth VARCHAR(256) NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        """
    )
    op.execute("CREATE INDEX idx_push_subscriptions_user_id ON push_subscriptions (user_id);")
    op.execute(
        """
        CREATE TABLE push_subscription_phones (
            subscription_id UUID NOT NULL REFERENCES push_subscriptions(id) ON DELETE CASCADE,
            phone VARCHAR(32) NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            PRIMARY KEY (subscription_id, phone)
        );
        """
    )
    op.execute(
        "CREATE INDEX idx_push_subscription_phones_phone ON push_subscription_phones (phone);"
    )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS push_subscription_phones;")
    op.execute("DROP TABLE IF EXISTS push_subscriptions;")
