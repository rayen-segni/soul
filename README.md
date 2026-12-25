# Soul — Clothing Brand E-commerce Platform

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-15.3.3-black?logo=next.js&logoColor=white" />
  <img src="https://img.shields.io/badge/React-19.1.0-149ECA?logo=react&logoColor=white" />
  <img src="https://img.shields.io/badge/TypeScript-5.8.3-3178C6?logo=typescript&logoColor=white" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4.1.8-06B6D4?logo=tailwindcss&logoColor=white" />
  <img src="https://img.shields.io/badge/FastAPI-0.115.0-009688?logo=fastapi&logoColor=white" />
  <img src="https://img.shields.io/badge/Python-3.12%2B-3776AB?logo=python&logoColor=white" />
  <img src="https://img.shields.io/badge/PostgreSQL-15%2B-4169E1?logo=postgresql&logoColor=white" />
</p>

<p align="center">
  <strong>Live Website:</strong>
  <a href="https://soul-brand.netlify.app">soul-brand.netlify.app</a>
</p>

---

## Overview

**Soul** is a full-stack e-commerce and preorder platform developed for a clothing brand. It provides customers with a modern shopping experience while offering administrators a centralized interface to manage products, users, orders, and customer feedback.

The platform combines a responsive storefront, product customization, guest and authenticated preorders, account management, and a role-based administration dashboard.

## Project Information

| Property | Description |
|---|---|
| Project | Soul |
| Type | Full-Stack Web Application |
| Domain | Fashion / E-commerce |
| Architecture | Decoupled Frontend & Backend |
| Frontend | Next.js Application |
| Backend | FastAPI REST API |
| Database | PostgreSQL |
| Frontend Hosting | Netlify |
| Live Domain | [soul-brand.netlify.app](https://soul-brand.netlify.app) |


### Development Tools

- **Git & GitHub** — Version control and source code management.
- **Postman** — API testing.
- **VS Code** — Development environment.
- **pnpm** — Frontend package management.
- **uv** — Python dependency and environment management.

*Version numbers represent declared dependency versions or documented minimum requirements. They are not necessarily the exact installed versions.*

---

## Main Features

### 1. E-commerce Storefront

- Responsive landing page and product catalog.
- Product browsing and detailed product pages.
- Product image galleries.
- Product availability and stock information.
- Search and advanced filtering.
- Sorting and pagination.
- Product color and size selection.
- Dynamic pricing and quantity selection.

### 2. Product Size Recommendation

A dedicated size recommendation tool helps customers identify a suitable clothing size using configurable measurement profiles.

- Height and weight inputs.
- Configurable sizing profiles.
- Automatic size estimation.
- Direct size selection from the recommendation.
- Fit disclaimer to communicate that the result is an estimate.

The recommendation engine is implemented as a framework-independent TypeScript utility with unit tests.

### 3. Preorder Management

The platform supports both authenticated and guest preorders.

- Guest checkout without account registration.
- Authenticated customer checkout.
- Product color and size selection.
- Quantity validation.
- Delivery information collection.
- Server-side price calculation.
- Automatic stock deduction.
- Order confirmation and receipt.

### 4. Customer Accounts

- User registration and authentication.
- Profile management.
- Personal order history.
- Account-based feedback management.
- Protected customer routes.

### 5. Administration Dashboard

A dedicated administration interface provides centralized management of the platform.

- Product creation, editing, and management.
- User management and role assignment.
- Order monitoring and status updates.
- Customer feedback moderation.
- Responsive dashboard interface.
- A5 order packing-sheet preview and PDF printing.

### 6. Customer Feedback

- Anonymous and authenticated feedback submissions.
- Optional product ratings.
- Rating-based filtering.
- Feedback editing and deletion.
- Ownership-based permissions.
- Administrator moderation.

---

## System Architecture

Soul follows a decoupled frontend/backend architecture.

```mermaid
flowchart TD
    USER["Customer / Administrator"]

    subgraph FRONTEND["Frontend — Next.js"]
        UI["User Interface"]
        ROUTES["Next.js Route Handlers"]
        AUTH["Authentication Proxy"]
    end

    subgraph BACKEND["Backend — FastAPI"]
        API["API Layer"]
        SECURITY["Authentication & Authorization"]
        SERVICES["Service Layer"]
        REPOSITORIES["Repository Layer"]
        DBPOOL["Psycopg Async Connection Pool"]
    end

    DATABASE[("PostgreSQL Database")]

    USER --> UI
    UI --> ROUTES
    ROUTES --> AUTH
    AUTH --> API
    API --> SECURITY
    SECURITY --> SERVICES
    SERVICES --> REPOSITORIES
    REPOSITORIES --> DBPOOL
    DBPOOL --> DATABASE
```

### Frontend Architecture

The frontend is built with Next.js App Router and separates reusable components, application features, configuration, and shared utilities.

Main responsibilities:

- Rendering storefront and administration pages.
- Managing interactive UI components.
- Handling customer authentication interfaces.
- Validating user input.
- Communicating with the backend through Next.js API Route Handlers.
- Managing responsive layouts and navigation.

### Backend Architecture

The backend follows a layered architecture to separate HTTP handling, business logic, and database operations.

| Layer | Responsibility |
|---|---|
| API | HTTP endpoints and request handling |
| Core | Configuration, security, and dependencies |
| Schemas | Request validation and response serialization |
| Services | Business rules and application logic |
| Repositories | Database queries and persistence |
| Database | Connection management and PostgreSQL integration |

---

## Authentication & Security

The application implements authentication and authorization mechanisms to protect customer and administrator operations.

- JWT-based authentication.
- Argon2id password hashing.
- HttpOnly authentication cookies.
- Role-based access control.
- Protected API endpoints.
- Ownership validation for customer resources.
- Active-account verification.
- Token version validation for session invalidation.
- Pydantic request validation.
- Parameterized SQL queries.
- Explicit database constraints.

### User Roles

| Role | Permissions |
|---|---|
| GUEST | Browse products, submit guest preorders, and provide anonymous feedback |
| USER | Guest capabilities, profile management, personal orders, and feedback management |
| ADMIN | Full user, product, order, and feedback management |

---

## Database Design

The application uses PostgreSQL as its primary relational database.

The main database entities are:

| Table | Description |
|---|---|
| `users` | Customer and administrator accounts |
| `products` | Clothing products, prices, variants, and stock |
| `orders` | Customer preorders and order information |
| `feedbacks` | Customer reviews and feedback |

### Database Characteristics

- UUID primary keys.
- Foreign-key relationships.
- Check constraints for business rules.
- Indexed search and filtering fields.
- JSONB columns for product colors and sizes.
- Automatic `created_at` and `updated_at` timestamps.
- Alembic database migrations.
- Referential integrity rules preserving historical orders.

### Order Integrity

Order creation is handled through database transactions.

The backend locks the selected product row before validating stock and creating the order. This prevents concurrent requests from overselling available inventory.

Order records also preserve customer and pricing snapshots to maintain historical order information.

---

## Repository Structure

```text
soul/
│
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── lib/
│   │   ├── config/
│   │   └── types/
│   │
│   ├── public/
│   ├── docs/
│   └── package.json
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── repositories/
│   │   ├── db/
│   │   └── utils/
│   │
│   ├── migrations/
│   ├── tests/
│   ├── docs/
│   └── pyproject.toml
│
└── README.md
```

---

## Local Development

### Prerequisites

- Python 3.12+
- Node.js 20+
- pnpm 9+
- uv
- PostgreSQL 15+

### Backend Setup

```bash
cd backend

# Create environment configuration
cp .env.example .env

# Install dependencies
uv sync

# Apply database migrations
uv run alembic upgrade head

# Create administrator account
uv run python -m app.utils.create_admin

# Start the development server
uv run uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Configure the required environment variables in `.env`, including:

- `DATABASE_URL`
- `TEST_DATABASE_URL`
- `JWT_SECRET_KEY`
- `CORS_ORIGINS`

Backend endpoints:

- Health: `http://localhost:8000/health`
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

### Frontend Setup

```bash
cd frontend

# Install dependencies
pnpm install

# Create environment configuration
cp .env.example .env.local

# Start development server
pnpm dev
```

Configure the required API environment variables, including `NEXT_PUBLIC_API_BASE_URL` and `BACKEND_API_URL` where applicable.

The frontend development server runs on:

`http://localhost:3001`

### Useful Commands

| Command | Description |
|---|---|
| `pnpm dev` | Start frontend development server |
| `pnpm build` | Build frontend for production |
| `pnpm typecheck` | Run TypeScript checks |
| `pnpm lint` | Run ESLint |
| `pnpm test` | Run frontend tests |
| `uv run pytest -v` | Run backend tests |
| `uv run ruff check app tests` | Run backend linting |
| `uv run alembic upgrade head` | Apply database migrations |

---

## Project Documentation

Detailed technical documentation is maintained separately for each application.

### Frontend Documentation

- [Architecture](frontend/docs/architecture.md)
- [Design System](frontend/docs/design-system.md)
- [API Integration](frontend/docs/api-integration.md)
- [SEO & Performance](frontend/docs/seo.md)
- [Reusable Components](frontend/docs/components.md)

### Backend Documentation

- [Architecture](backend/docs/architecture.md)
- [API Reference](backend/docs/api.md)
- [Database Design](backend/docs/database.md)
- [Architecture Diagrams](backend/docs/diagrams.md)
- [Local Setup](backend/docs/local-setup.md)

---

## Deployment

The public storefront is deployed on Netlify.

**Production Website:**  
https://soul-brand.netlify.app

The frontend communicates with the deployed FastAPI backend through its configured API endpoint.

Production deployment requires:

- A deployed FastAPI application.
- A PostgreSQL database.
- Correct frontend API environment variables.
- Configured backend CORS origins.
- HTTPS and secure authentication cookies.
- Applied database migrations.

---

## License

No open-source license is currently specified for this project. All rights are reserved by the project owner unless a license is added.
