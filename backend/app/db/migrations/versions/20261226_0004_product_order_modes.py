"""Add product order modes, customization visibility, and waitlist entries.

Revision ID: 0004_product_order_modes
Revises: 0003_add_order_type
Create Date: 2026-12-26
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0004_product_order_modes"
down_revision: str | None = "0003_add_order_type"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        ALTER TABLE products
        ADD COLUMN order_type VARCHAR(16) NOT NULL DEFAULT 'PRE_ORDER'
            CHECK (order_type IN ('PRE_ORDER', 'WAITLIST', 'ORDER')),
        ADD COLUMN is_customizable BOOLEAN NOT NULL DEFAULT TRUE,
        ADD COLUMN customization_opens_at DATE NULL,
        ADD CONSTRAINT ck_products_customization_mode CHECK (
            is_customizable OR (
                order_type = 'WAITLIST'
                AND customization_opens_at IS NOT NULL
            )
        );
        """
    )
    op.execute(
        """
        CREATE TABLE waitlist_entries (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
            user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
            first_name VARCHAR(100) NOT NULL,
            last_name VARCHAR(100) NOT NULL,
            phone VARCHAR(32) NOT NULL,
            selected_color VARCHAR(64) NULL,
            selected_size VARCHAR(32) NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        """
    )
    op.execute("CREATE INDEX idx_waitlist_entries_product_id ON waitlist_entries (product_id);")
    op.execute(
        "CREATE INDEX idx_waitlist_entries_created_at ON waitlist_entries (created_at DESC);"
    )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS waitlist_entries;")
    op.execute(
        """
        ALTER TABLE products
        DROP CONSTRAINT IF EXISTS ck_products_customization_mode,
        DROP COLUMN IF EXISTS customization_opens_at,
        DROP COLUMN IF EXISTS is_customizable,
        DROP COLUMN IF EXISTS order_type;
        """
    )
