"""Compatibility marker for the removed browser-push migration.

Revision ID: 0006_browser_push
Revises: 0005_delivery_numbers
"""

from collections.abc import Sequence

revision: str = "0006_browser_push"
down_revision: str | None = "0005_delivery_numbers"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Keep databases stamped with the removed revision upgradeable."""


def downgrade() -> None:
    """The compatibility marker has no schema changes to reverse."""
