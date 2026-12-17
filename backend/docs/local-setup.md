# Running the Backend Locally

This guide walks through running the Soul Clothing Brand API locally on Ubuntu/Linux, both on an already-configured machine and from a fresh clone.

---

## Option A: Quick Start (If PostgreSQL & `.env` Are Already Configured)

From `/home/rayen/projects/soul/backend`:

```bash
# 1. Install/sync dependencies
uv sync

# 2. Ensure migrations are up to date
uv run alembic upgrade head

# 3. (First time only) Create an ADMIN account
uv run python -m app.utils.create_admin

# 4. Start the API server
uv run uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Verify the server is running:

```bash
curl http://localhost:8000/health
```

Expected response:

```json
{"status":"healthy","database":"ok"}
```

Open interactive API documentation in your browser:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

---

## Option B: Fresh Local Setup (Step-by-Step)

### 1. Check Prerequisites

Make sure **UV**, **Python 3.12+**, and **PostgreSQL** are installed and running:

```bash
uv --version
pg_isready
```

If UV is missing:

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

If PostgreSQL is stopped:

```bash
sudo systemctl start postgresql
pg_isready
```

Note the port shown by `pg_isready` (typically `5432`, or `5433` if multiple PostgreSQL clusters are installed on Ubuntu).

### 2. Install Project Dependencies

```bash
cd /home/rayen/projects/soul/backend
uv sync
```

### 3. Create Local PostgreSQL Role & Databases

Replace `-p 5433` with `-p 5432` if your PostgreSQL runs on port `5432`:

```bash
psql -p 5433 -d postgres -c "CREATE ROLE soul_app WITH LOGIN PASSWORD 'soul_dev_password_123';"
psql -p 5433 -d postgres -c "CREATE DATABASE soul_db OWNER soul_app;"
psql -p 5433 -d postgres -c "CREATE DATABASE soul_test_db OWNER soul_app;"
psql -p 5433 -d soul_db -c "GRANT ALL ON SCHEMA public TO soul_app;"
psql -p 5433 -d soul_test_db -c "GRANT ALL ON SCHEMA public TO soul_app;"
```

*(If your local OS user does not have PostgreSQL superuser access, prefix those commands with `sudo -u postgres`, e.g., `sudo -u postgres psql ...`.)*

### 4. Configure `.env`

Copy the template and generate a JWT secret:

```bash
cp .env.example .env
python3 -c "import secrets; print(secrets.token_urlsafe(48))"
```

Update `.env` with your local PostgreSQL port/credentials, generated `JWT_SECRET_KEY`, and frontend origin(s):

```env
APP_ENV=development
APP_NAME="Soul Clothing Brand API"
API_V1_PREFIX=/api/v1

DATABASE_URL=postgresql://soul_app:soul_dev_password_123@localhost:5433/soul_db
TEST_DATABASE_URL=postgresql://soul_app:soul_dev_password_123@localhost:5433/soul_test_db

DB_POOL_MIN_SIZE=2
DB_POOL_MAX_SIZE=10
DB_POOL_TIMEOUT=30.0

JWT_SECRET_KEY=paste_your_generated_random_secret_here
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60

CORS_ORIGINS=["http://localhost:3000","http://localhost:5173"]
```

If your frontend runs on another port (e.g., `http://localhost:4200`), add it to `CORS_ORIGINS`.

### 5. Run Database Migrations

```bash
uv run alembic upgrade head
uv run alembic current
```

### 6. Provision Your Initial Admin User

```bash
uv run python -m app.utils.create_admin \
  --first-name "Admin" \
  --last-name "Soul" \
  --age 30 \
  --phone "+21620000001" \
  --home-address "1 HQ Avenue, Tunis"
```

You will be prompted securely for the admin password (minimum 8 characters).

### 7. Start the Server

```bash
uv run uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

---

## Quick Local Smoke Test with `curl`

### 1. Log in as Admin and Capture Token

```bash
TOKEN=$(curl -s -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"phone":"+21620000001","password":"YOUR_ADMIN_PASSWORD"}' \
  | python3 -c "import sys, json; print(json.load(sys.stdin)['access_token'])")
```

### 2. Create a Product (Admin)

```bash
curl -s -X POST http://localhost:8000/api/v1/products \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reference": "SOUL-HD-001",
    "name": "Heavyweight Oversized Hoodie",
    "unit_price": "149.00",
    "quantity": 25,
    "available_colors": ["Black", "Sand"],
    "available_sizes": ["S", "M", "L", "XL"],
    "description": "480gsm organic cotton hoodie"
  }' | python3 -m json.tool
```

### 3. Browse Active Products (Public)

```bash
curl -s "http://localhost:8000/api/v1/products?search=hoodie" | python3 -m json.tool
```

---

## Running Tests & Linter Locally

### How Test Isolation Works

- Tests read `TEST_DATABASE_URL` from `.env` (for example, `postgresql://soul_app:soul_dev_password_123@localhost:5433/soul_test_db`) and refuse to run if `TEST_DATABASE_URL` is missing or matches `DATABASE_URL`.
- On test session startup, `tests/conftest.py` automatically runs `alembic upgrade head` against `TEST_DATABASE_URL`.
- Before each test, all tables (`feedbacks`, `orders`, `products`, `users`) are truncated with `RESTART IDENTITY CASCADE`, keeping your `soul_db` development data completely untouched.

### Run the Full Test Suite

Run Pytest from inside the `backend/` directory (so `pyproject.toml` pytest settings are loaded):

```bash
cd /home/rayen/projects/soul/backend
uv run pytest -v
```

Or from the parent `soul/` directory:

```bash
uv run --directory backend pytest -v
```

### Run a Specific Test Module or Single Test

```bash
# Run a single module
uv run pytest -v tests/test_auth.py
uv run pytest -v tests/test_users.py
uv run pytest -v tests/test_products.py
uv run pytest -v tests/test_orders.py
uv run pytest -v tests/test_feedbacks.py

# Run a single test by name
uv run pytest -v tests/test_orders.py -k "test_concurrent_orders_prevent_overselling"

# Stop on first failure with short tracebacks
uv run pytest -x --tb=short
```

### Run Linter Checks

```bash
uv run ruff check app tests
```

---

## Troubleshooting

- **`connection refused` on port `5432` or `5433`**: Run `pg_isready` and `pg_lsclusters` (on Ubuntu) to see which port PostgreSQL is listening on, then update `DATABASE_URL` and `TEST_DATABASE_URL` in `.env`.
- **`permission denied for schema public`**: Connect to the database as `postgres` (or your superuser) and run `GRANT ALL ON SCHEMA public TO soul_app;`.
- **`TEST_DATABASE_URL must be configured` when running Pytest**: Ensure `.env` exists and `TEST_DATABASE_URL` is set to a separate database from `DATABASE_URL`.
- **CORS errors from local frontend**: Add the exact frontend origin (including scheme and port, e.g., `http://localhost:5173`) to `CORS_ORIGINS` in `.env` and restart Uvicorn.
