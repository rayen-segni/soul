"""Add multi-angle product image metadata.

Revision ID: 0007_product_images
Revises: 0006_browser_push
Create Date: 2026-12-27
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0007_product_images"
down_revision: str | None = "0006_browser_push"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE product_images (
            product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
            angle VARCHAR(16) NOT NULL CHECK (
                angle IN ('back', 'left', 'right', 'detail', 'additional')
            ),
            url VARCHAR(512) NOT NULL,
            CONSTRAINT pk_product_images PRIMARY KEY (product_id, angle)
        );
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS product_images;")
