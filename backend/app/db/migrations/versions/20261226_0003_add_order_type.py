"""Add order type to order records.

Revision ID: 0003_add_order_type
Revises: 0002_add_product_image_url
Create Date: 2026-12-26
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0003_add_order_type"
down_revision: str | None = "0002_add_product_image_url"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        ALTER TABLE orders
        ADD COLUMN IF NOT EXISTS order_type VARCHAR(16) NOT NULL DEFAULT 'PRE_ORDER'
            CHECK (order_type IN ('PRE_ORDER', 'WAITLIST', 'ORDER'));
        """
    )


def downgrade() -> None:
    op.execute("ALTER TABLE orders DROP COLUMN IF EXISTS order_type;")
