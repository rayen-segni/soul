"""Add alternate delivery numbers to orders and waitlist entries.

Revision ID: 0005_delivery_numbers
Revises: 0004_product_order_modes
Create Date: 2026-12-26
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0005_delivery_numbers"
down_revision: str | None = "0004_product_order_modes"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        ALTER TABLE orders
        ADD COLUMN delivery_number VARCHAR(32) NULL;
        """
    )
    op.execute(
        """
        ALTER TABLE waitlist_entries
        ADD COLUMN delivery_number VARCHAR(32) NULL;
        """
    )


def downgrade() -> None:
    op.execute(
        """
        ALTER TABLE waitlist_entries
        DROP COLUMN IF EXISTS delivery_number;
        """
    )
    op.execute(
        """
        ALTER TABLE orders
        DROP COLUMN IF EXISTS delivery_number;
        """
    )
