# Database Design & Schema Reference

## Overview

The PostgreSQL schema uses `UUID` primary keys (`gen_random_uuid()`), `TIMESTAMPTZ` audit columns maintained by a shared `set_updated_at()` trigger, strict `CHECK` constraints for domain invariants, and explicit `ON DELETE` rules to preserve historical orders and feedback.

## Tables

### 1. `users`

Stores authenticated customer (`USER`) and administrator (`ADMIN`) accounts. Unauthenticated guests are not stored as user rows.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | User identifier |
| `first_name` | `VARCHAR(100)` | `NOT NULL` | Customer first name |
| `last_name` | `VARCHAR(100)` | `NOT NULL` | Customer last name |
| `age` | `INTEGER` | `NOT NULL CHECK (age >= 13 AND age <= 120)` | Validated age |
| `phone` | `VARCHAR(32)` | `NOT NULL UNIQUE (uq_users_phone)` | Normalized login identifier |
| `home_address` | `TEXT` | `NOT NULL` | Default home address |
| `role` | `VARCHAR(16)` | `NOT NULL DEFAULT 'USER' CHECK (role IN ('ADMIN', 'USER'))` | RBAC role |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Argon2id hash (never serialized) |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Account activation flag |
| `token_version` | `INTEGER` | `NOT NULL DEFAULT 1` | Incremented on role/status/password change |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Updated via `trg_users_updated_at` |

Indexes: `uq_users_phone`, `idx_users_role`, `idx_users_is_active`, `idx_users_created_at`.

### 2. `products`

Stores clothing catalog items available for browsing and preordering.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Product identifier |
| `reference` | `VARCHAR(64)` | `NOT NULL UNIQUE (uq_products_reference)` | Unique SKU/reference |
| `name` | `VARCHAR(200)` | `NOT NULL` | Product title |
| `unit_price` | `NUMERIC(12, 2)` | `NOT NULL CHECK (unit_price > 0)` | Authoritative unit price |
| `quantity` | `INTEGER` | `NOT NULL CHECK (quantity >= 0)` | Available preorder stock |
| `available_colors` | `JSONB` | `NOT NULL DEFAULT '[]'::jsonb`, array check | Allowed colors |
| `available_sizes` | `JSONB` | `NOT NULL DEFAULT '[]'::jsonb`, array check | Allowed sizes |
| `description` | `TEXT` | `NULL` | Optional description |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Controls public visibility |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Updated via `trg_products_updated_at` |

Indexes: `uq_products_reference`, `idx_products_is_active`, `idx_products_unit_price`, `idx_products_created_at`, `idx_products_colors_gin` (GIN), `idx_products_sizes_gin` (GIN).

### 3. `orders`

Stores authenticated and guest preorders along with an immutable customer snapshot at the time of ordering.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Order identifier |
| `user_id` | `UUID` | `NULL REFERENCES users(id) ON DELETE SET NULL` | `NULL` for guest orders or deleted users |
| `product_id` | `UUID` | `NOT NULL REFERENCES products(id) ON DELETE RESTRICT` | Prevents deleting ordered products |
| `quantity` | `INTEGER` | `NOT NULL CHECK (quantity > 0)` | Ordered units |
| `unit_price` | `NUMERIC(12, 2)` | `NOT NULL CHECK (unit_price > 0)` | Unit price snapshot |
| `total_price` | `NUMERIC(14, 2)` | `NOT NULL CHECK (total_price > 0)` | Server-computed `unit_price * quantity` |
| `selected_color` | `VARCHAR(64)` | `NULL` | Validated color option |
| `selected_size` | `VARCHAR(32)` | `NULL` | Validated size option |
| `customer_first_name` | `VARCHAR(100)` | `NOT NULL` | Snapshot first name |
| `customer_last_name` | `VARCHAR(100)` | `NOT NULL` | Snapshot last name |
| `customer_age` | `INTEGER` | `NOT NULL CHECK (customer_age >= 13 AND customer_age <= 120)` | Snapshot age |
| `customer_phone` | `VARCHAR(32)` | `NOT NULL` | Snapshot phone |
| `delivery_number` | `VARCHAR(32)` | `NULL` | Alternate delivery phone; `NULL` means use `customer_phone` |
| `delivery_address` | `TEXT` | `NOT NULL` | Delivery destination |
| `status` | `VARCHAR(20)` | `NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED'))` | Preorder status |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Updated via `trg_orders_updated_at` |

Indexes: `idx_orders_user_id`, `idx_orders_product_id`, `idx_orders_status`, `idx_orders_created_at`.

### 4. `waitlist_entries`

Stores customer interest in waitlist products without reserving inventory. The delivery number uses `delivery_number` when an alternate was provided; otherwise it falls back to `phone`.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Entry identifier |
| `product_id` | `UUID` | `NOT NULL REFERENCES products(id) ON DELETE CASCADE` | Waitlisted product |
| `user_id` | `UUID` | `NULL REFERENCES users(id) ON DELETE SET NULL` | `NULL` for guests or deleted users |
| `first_name` | `VARCHAR(100)` | `NOT NULL` | Signup first name |
| `last_name` | `VARCHAR(100)` | `NOT NULL` | Signup last name |
| `phone` | `VARCHAR(32)` | `NOT NULL` | Saved/contact phone snapshot |
| `delivery_number` | `VARCHAR(32)` | `NULL` | Alternate delivery number |
| `selected_color` | `VARCHAR(64)` | `NULL` | Requested color |
| `selected_size` | `VARCHAR(32)` | `NULL` | Requested size |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Creation timestamp |

Indexes: `idx_waitlist_entries_product_id`, `idx_waitlist_entries_created_at`.

### 5. `push_subscriptions`

Stores browser push endpoints for admins and waitlist customers. Admin endpoints are matched by user ID; guest/customer endpoints can be associated with multiple contact phones through `push_subscription_phones`.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Subscription identifier |
| `user_id` | `UUID` | `NULL REFERENCES users(id) ON DELETE CASCADE` | Admin account when used for admin alerts |
| `endpoint` | `VARCHAR(2048)` | `NOT NULL UNIQUE` | Browser push service URL |
| `p256dh` | `VARCHAR(256)` | `NOT NULL` | Browser public encryption key |
| `auth` | `VARCHAR(256)` | `NOT NULL` | Browser authentication secret |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Last refreshed subscription |

### 6. `push_subscription_phones`

Links a browser endpoint to each phone used for a waitlist signup. A composite primary key prevents duplicate links while allowing one browser to follow several waitlist entries.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `subscription_id` | `UUID` | `NOT NULL REFERENCES push_subscriptions(id) ON DELETE CASCADE` | Browser subscription |
| `phone` | `VARCHAR(32)` | `NOT NULL` | Effective waitlist contact phone |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Link creation timestamp |

Indexes: `idx_push_subscriptions_user_id`, `idx_push_subscription_phones_phone`.

### 7. `feedbacks`

Stores customer and anonymous feedback optionally linked to a user and/or product.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Feedback identifier |
| `user_id` | `UUID` | `NULL REFERENCES users(id) ON DELETE SET NULL` | `NULL` for anonymous feedback |
| `product_id` | `UUID` | `NULL REFERENCES products(id) ON DELETE SET NULL` | Optional product link |
| `content` | `TEXT` | `NOT NULL CHECK (char_length(btrim(content)) > 0)` | Feedback body |
| `rating` | `INTEGER` | `NULL CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5))` | Optional 1-5 rating |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Updated via `trg_feedbacks_updated_at` |

Indexes: `idx_feedbacks_user_id`, `idx_feedbacks_product_id`, `idx_feedbacks_rating`, `idx_feedbacks_created_at`.

## Referential Integrity & Historical Preservation

- **User Deletion (`ON DELETE SET NULL`)**: Deleting a user sets `user_id = NULL` on their historical `orders`, `waitlist_entries`, and `feedbacks`. Because orders and waitlist entries retain contact snapshots and the effective delivery number, historical records remain intact and auditable.
- **Product Deletion (`ON DELETE RESTRICT` on `orders`, `ON DELETE SET NULL` on `feedbacks`)**: Products referenced by existing orders cannot be hard-deleted (API returns `409 Conflict`). Administrators deactivate such products by setting `is_active = false`.
