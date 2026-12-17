"""Initial database schema for users, products, orders, and feedbacks.

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-17
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0001_initial_schema"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS pgcrypto;")

    op.execute(
        """
        CREATE OR REPLACE FUNCTION set_updated_at()
        RETURNS TRIGGER AS $$
        BEGIN
            NEW.updated_at = NOW();
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
        """
    )

    op.execute(
        """
        CREATE TABLE users (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            first_name VARCHAR(100) NOT NULL,
            last_name VARCHAR(100) NOT NULL,
            age INTEGER NOT NULL CHECK (age >= 13 AND age <= 120),
            phone VARCHAR(32) NOT NULL,
            home_address TEXT NOT NULL,
            role VARCHAR(16) NOT NULL DEFAULT 'USER' CHECK (role IN ('ADMIN', 'USER')),
            password_hash VARCHAR(255) NOT NULL,
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            token_version INTEGER NOT NULL DEFAULT 1,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            CONSTRAINT uq_users_phone UNIQUE (phone)
        );
        """
    )
    op.execute("CREATE INDEX idx_users_role ON users (role);")
    op.execute("CREATE INDEX idx_users_is_active ON users (is_active);")
    op.execute("CREATE INDEX idx_users_created_at ON users (created_at DESC);")
    op.execute(
        """
        CREATE TRIGGER trg_users_updated_at
        BEFORE UPDATE ON users
        FOR EACH ROW
        EXECUTE FUNCTION set_updated_at();
        """
    )

    op.execute(
        """
        CREATE TABLE products (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            reference VARCHAR(64) NOT NULL,
            name VARCHAR(200) NOT NULL,
            unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price > 0),
            quantity INTEGER NOT NULL CHECK (quantity >= 0),
            available_colors JSONB NOT NULL DEFAULT '[]'::jsonb
                CHECK (jsonb_typeof(available_colors) = 'array'),
            available_sizes JSONB NOT NULL DEFAULT '[]'::jsonb
                CHECK (jsonb_typeof(available_sizes) = 'array'),
            description TEXT NULL,
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            CONSTRAINT uq_products_reference UNIQUE (reference)
        );
        """
    )
    op.execute("CREATE INDEX idx_products_is_active ON products (is_active);")
    op.execute("CREATE INDEX idx_products_unit_price ON products (unit_price);")
    op.execute("CREATE INDEX idx_products_created_at ON products (created_at DESC);")
    op.execute("CREATE INDEX idx_products_colors_gin ON products USING GIN (available_colors);")
    op.execute("CREATE INDEX idx_products_sizes_gin ON products USING GIN (available_sizes);")
    op.execute(
        """
        CREATE TRIGGER trg_products_updated_at
        BEFORE UPDATE ON products
        FOR EACH ROW
        EXECUTE FUNCTION set_updated_at();
        """
    )

    op.execute(
        """
        CREATE TABLE orders (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
            product_id UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
            quantity INTEGER NOT NULL CHECK (quantity > 0),
            unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price > 0),
            total_price NUMERIC(14, 2) NOT NULL CHECK (total_price > 0),
            selected_color VARCHAR(64) NULL,
            selected_size VARCHAR(32) NULL,
            customer_first_name VARCHAR(100) NOT NULL,
            customer_last_name VARCHAR(100) NOT NULL,
            customer_age INTEGER NOT NULL CHECK (customer_age >= 13 AND customer_age <= 120),
            customer_phone VARCHAR(32) NOT NULL,
            delivery_address TEXT NOT NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                CHECK (status IN ('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED')),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        """
    )
    op.execute("CREATE INDEX idx_orders_user_id ON orders (user_id);")
    op.execute("CREATE INDEX idx_orders_product_id ON orders (product_id);")
    op.execute("CREATE INDEX idx_orders_status ON orders (status);")
    op.execute("CREATE INDEX idx_orders_created_at ON orders (created_at DESC);")
    op.execute(
        """
        CREATE TRIGGER trg_orders_updated_at
        BEFORE UPDATE ON orders
        FOR EACH ROW
        EXECUTE FUNCTION set_updated_at();
        """
    )

    op.execute(
        """
        CREATE TABLE feedbacks (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
            product_id UUID NULL REFERENCES products(id) ON DELETE SET NULL,
            content TEXT NOT NULL CHECK (char_length(btrim(content)) > 0),
            rating INTEGER NULL CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        """
    )
    op.execute("CREATE INDEX idx_feedbacks_user_id ON feedbacks (user_id);")
    op.execute("CREATE INDEX idx_feedbacks_product_id ON feedbacks (product_id);")
    op.execute("CREATE INDEX idx_feedbacks_rating ON feedbacks (rating);")
    op.execute("CREATE INDEX idx_feedbacks_created_at ON feedbacks (created_at DESC);")
    op.execute(
        """
        CREATE TRIGGER trg_feedbacks_updated_at
        BEFORE UPDATE ON feedbacks
        FOR EACH ROW
        EXECUTE FUNCTION set_updated_at();
        """
    )


def downgrade() -> None:
    op.execute("DROP TRIGGER IF EXISTS trg_feedbacks_updated_at ON feedbacks;")
    op.execute("DROP TABLE IF EXISTS feedbacks;")

    op.execute("DROP TRIGGER IF EXISTS trg_orders_updated_at ON orders;")
    op.execute("DROP TABLE IF EXISTS orders;")

    op.execute("DROP TRIGGER IF EXISTS trg_products_updated_at ON products;")
    op.execute("DROP TABLE IF EXISTS products;")

    op.execute("DROP TRIGGER IF EXISTS trg_users_updated_at ON users;")
    op.execute("DROP TABLE IF EXISTS users;")

    op.execute("DROP FUNCTION IF EXISTS set_updated_at();")
