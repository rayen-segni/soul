"""Add nullable image_url column to products table.

Revision ID: 0002_add_product_image_url
Revises: 0001_initial_schema
Create Date: 2026-12-25
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0002_add_product_image_url"
down_revision: str | None = "0001_initial_schema"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        ALTER TABLE products
        ADD COLUMN IF NOT EXISTS image_url VARCHAR(512) NULL;
        """
    )


def downgrade() -> None:
    op.execute(
        """
        ALTER TABLE products
        DROP COLUMN IF EXISTS image_url;
        """
    )
