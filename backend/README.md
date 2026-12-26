# Soul Clothing Brand — Backend REST API

Production REST API backend for a startup clothing brand preorder platform, built with **FastAPI**, **PostgreSQL**, **Psycopg 3 (async, no ORM)**, **Alembic**, **Pydantic v2**, **Argon2**, **JWT**, **UV**, and **Pytest**.

> Need a walkthrough with curl checks and troubleshooting? See the [Local Setup & Run Guide](docs/local-setup.md).

---

## 1. Prerequisites (Ubuntu)

- **Python 3.12+** (managed automatically or via `uv`)
- **UV** package and project manager (`https://docs.astral.sh/uv/`)
- **PostgreSQL 15+** running locally or remotely

Install UV if not already installed:

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

---

## 2. Virtual Environment & Dependency Installation

Inside the `backend/` directory:

```bash
uv sync
```

This creates `.venv` with Python 3.12+ and installs all locked runtime and development dependencies from `uv.lock`.

---

## 3. PostgreSQL Database Creation

Create a dedicated PostgreSQL role and separate development/test databases (example on port `5432`, or `5433` depending on your Ubuntu cluster):

```bash
sudo -u postgres psql -c "CREATE ROLE soul_app WITH LOGIN PASSWORD 'change_me_db_password';"
sudo -u postgres psql -c "CREATE DATABASE soul_db OWNER soul_app;"
sudo -u postgres psql -c "CREATE DATABASE soul_test_db OWNER soul_app;"
```

---

## 4. Environment Configuration

Copy `.env.example` to `.env` (never commit `.env`):

```bash
cp .env.example .env
```

Generate a strong JWT secret and update `.env`:

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(48))"
```

Required environment variables:

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection URI for the application |
| `TEST_DATABASE_URL` | Separate PostgreSQL URI used by Pytest |
| `JWT_SECRET_KEY` | Signing secret for JWT access tokens (32+ chars in production) |
| `JWT_ALGORITHM` | JWT algorithm (default `HS256`) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token lifetime in minutes (default `60`) |
| `CORS_ORIGINS` | Allowed frontend origins (JSON list or comma-separated) |
| `APP_ENV` | `development`, `testing`, or `production` |
| `WEB_PUSH_VAPID_PUBLIC_KEY` | Public VAPID key used by browsers; required for push notifications |
| `WEB_PUSH_VAPID_PRIVATE_KEY_FILE` | Path to the private VAPID PEM key; keep this file secret |
| `WEB_PUSH_VAPID_SUBJECT` | Contact URI/email included in VAPID requests |

To enable browser notifications, run this from `backend/`:

```bash
uv run vapid --gen --applicationServerKey
```

Copy the printed Application Server Key and the private key path into `.env`. The generated
PEM files are git-ignored; keep the private key secure and never commit it. Browser push also
requires HTTPS (localhost is allowed for development). On iOS, users must add the site to
their Home Screen before enabling push notifications.

---

## 5. Running Database Migrations

Apply the Alembic schema migrations to your PostgreSQL database:

```bash
uv run alembic upgrade head
```

Run migrations against the same `DATABASE_URL` used by the API before serving requests. The latest migrations create `waitlist_entries` and browser push subscription storage; an `UndefinedTable` error means migrations have not been applied to the database selected by the running API.

Verify current migration revision:

```bash
uv run alembic current
```

---

## 6. Creating the Initial Administrator

No default administrator credentials are hardcoded. Provision an initial `ADMIN` account interactively via the CLI utility:

```bash
uv run python -m app.utils.create_admin
```

You can also pass non-password attributes as CLI flags and provide the password interactively (or via `ADMIN_INITIAL_PASSWORD` in automation):

```bash
uv run python -m app.utils.create_admin \
  --first-name "Admin" \
  --last-name "Soul" \
  --age 30 \
  --phone "26036363" \
  --home-address "Sidi Hassine, Tunis"
```

---

## 7. Starting the Development Server

Start FastAPI with Uvicorn:

```bash
uv run uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Verify service readiness at `http://localhost:8000/health`.

---

## 8. Running Automated Tests

Ensure `TEST_DATABASE_URL` in `.env` points to a separate PostgreSQL database (`soul_test_db`), not `DATABASE_URL`. `tests/conftest.py` automatically applies Alembic migrations to `TEST_DATABASE_URL` and truncates tables between tests.

Run the full test suite from inside `backend/` (so `pyproject.toml` pytest settings are loaded):

```bash
cd backend  # if running from the repository root
uv run pytest -v
```

Run a specific test file or test case:

```bash
uv run pytest -v tests/test_orders.py
uv run pytest -v tests/test_orders.py -k "test_concurrent_orders_prevent_overselling"
```

Run linter checks:

```bash
uv run ruff check app tests
```

---

## 9. Accessing API & Architecture Documentation

Once the server is running:

- **Swagger UI**: `http://localhost:8000/docs`
- **ReDoc**: `http://localhost:8000/redoc`
- **OpenAPI Schema**: `http://localhost:8000/openapi.json`

Project documentation files:

- [Local Setup & Run Guide](docs/local-setup.md)
- [API Integration Guide](docs/api.md)
- [Architecture Overview](docs/architecture.md)
- [Database Schema Reference](docs/database.md)
- [Mermaid Diagrams](docs/diagrams.md)
