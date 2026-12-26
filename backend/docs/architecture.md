# Backend Architecture

## Overview

The Soul Clothing Brand backend is a modular, asynchronous REST API built with **FastAPI**, **Pydantic v2**, **Psycopg 3**, and **PostgreSQL**. It deliberately avoids ORM layers (such as SQLAlchemy ORM or SQLModel) in favor of explicit, parameterized SQL inside dedicated repositories and explicit database transactions inside services.

## Layered Design

1. **API Layer (`app/api/`)**
   - Handles HTTP routing, request parsing, OpenAPI documentation, status codes, and response serialization.
   - Injects database connections and security dependencies (`get_current_user`, `get_optional_current_user`, `require_admin`).
   - Contains zero raw SQL and zero domain business logic.

2. **Authentication & Authorization (`app/core/security.py`, `app/core/dependencies.py`)**
   - **Password Hashing**: Argon2id via `argon2-cffi`.
   - **JWT Access Tokens**: Signed with `JWT_SECRET_KEY` and `JWT_ALGORITHM` via `PyJWT`, containing `sub` (user UUID), `role` (`ADMIN` or `USER`), `tv` (`token_version`), `type`, `iat`, and `exp`.
   - **Live Token Validation**: Every authenticated request verifies the token signature and expiration, then fetches the user record from PostgreSQL to confirm `is_active = TRUE`, `role == token.role`, and `token_version == token.tv`. Role changes, deactivations, or password updates immediately invalidate prior tokens.

3. **Validation Schemas (`app/schemas/`)**
   - Pydantic v2 request and response models with strict `extra="forbid"` on mutation payloads to block mass assignment and privilege escalation.
   - Normalizes and validates phone numbers, ages, non-empty text, prices, quantities, and variant arrays.

4. **Business Logic Layer (`app/services/`)**
   - Enforces domain invariants, ownership checks, pricing calculations, status transitions, and multi-step ACID transactions (`async with conn.transaction():`).
   - **Unified Order Core**: Both authenticated (`POST /api/v1/orders`) and guest (`POST /api/v1/orders/guest`) preorders converge into `OrderService._create_order_core`, preventing duplicate inventory, pricing, or validation logic.
   - **Concurrency Control**: Order creation locks the target product row with `SELECT ... FOR UPDATE` before checking and deducting inventory, preventing overselling under concurrent requests.

5. **Repository Layer (`app/repositories/`)**
   - Executes parameterized Psycopg 3 SQL queries (`%s` placeholders) with `dict_row` row factory.
   - Translates PostgreSQL constraint violations (`UniqueViolation`, `ForeignKeyViolation`) into clean domain errors (`ConflictError`).
   - Enforces strict column whitelists for dynamic `UPDATE` and `ORDER BY` clauses.

6. **Database & Infrastructure (`app/db/`, `app/core/config.py`, `app/core/exceptions.py`)**
   - Manages an asynchronous `psycopg_pool.AsyncConnectionPool` via FastAPI's `lifespan` context.
   - Manages schema migrations with Alembic using explicit PostgreSQL DDL (`op.execute(...)`).
   - Registers global exception handlers ensuring database internals and stack traces are never exposed to API clients.
   - Product image bytes are stored on the filesystem under `PICTURES_DIR` in
     per-product UUID directories; FastAPI serves the configured directory at
     `/pcitures`. Production deployments must mount this directory on persistent
     storage.
