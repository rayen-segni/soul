# API Integration Guide

This frontend communicates exclusively with the FastAPI backend documented in [../../backend/docs/api.md](../../backend/docs/api.md). It does not use mock data or invent backend endpoints.

## Environment Configuration

| Variable | Purpose | Default |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | FastAPI v1 base URL | `http://localhost:8000/api/v1` |
| `BACKEND_API_URL` | Server-side override (Docker/internal networking) | Falls back to `NEXT_PUBLIC_API_BASE_URL` |
| `AUTH_COOKIE_SECURE` | Set `true` behind HTTPS in production | `false` (for local `http://localhost`) |

## Client & Server Layers

- **Types**: `src/types/api.ts` mirrors backend Pydantic schemas (`UserResponse`, `ProductResponse`, `OrderResponse`, `FeedbackResponse`, `PaginatedResponse<T>`).
- **Server Client (`src/lib/api/server-client.ts`)**: Used in Server Components, `generateMetadata`, and `sitemap.ts`. Calls FastAPI directly using `BACKEND_API_URL`.
- **Browser Client (`src/lib/api/client.ts`)**: Used in Client Components. Calls same-origin Next.js Route Handlers (`/api/session/*` and `/api/proxy/*`).
- **Error Handling (`src/lib/api/errors.ts`)**: Parses FastAPI `{ detail, code, errors }` responses into typed `ApiError` instances and readable UI messages.

## Backend Endpoints Consumed

| Domain | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` (via `/api/session/*`) |
| Products | `GET /products`, `GET /products/{id}`, `POST /products`, `PATCH /products/{id}`, `DELETE /products/{id}` |
| Orders | `POST /orders` (authenticated), `POST /orders/guest` (guest), `GET /orders`, `GET /orders/{id}`, `PATCH /orders/{id}`, `DELETE /orders/{id}` |
| Waitlist | `POST /waitlist` (guest or authenticated), `GET /waitlist` (admin) |
| Notifications | `GET /notifications/push/public-key`, `POST /notifications/push/subscriptions` (admin) |
| Users | `GET /users`, `POST /users`, `GET /users/{id}`, `PATCH /users/{id}`, `DELETE /users/{id}` |
| Feedbacks | `GET /feedbacks`, `POST /feedbacks`, `PATCH /feedbacks/{id}`, `DELETE /feedbacks/{id}` |

## Authenticated vs. Guest Preorder Flows

- **Authenticated (`POST /api/v1/orders`)**: Sends the delivery phone (prefilled from the account), delivery address, and product selection. The backend keeps the saved phone as the customer snapshot and stores a separate `delivery_number` only when it differs.
- **Guest (`POST /api/v1/orders/guest`)**: Sends `customer` (`first_name`, `last_name`, `age`, `phone`, `delivery_address`) alongside the product selection. The guest phone is used as the delivery number; no account is required.
- Both flows prevent accidental double submission via React `submitting` state and display server-computed `unit_price` and `total_price` on confirmation.

## Browser Push Notifications

Waitlist signup asks for browser notification permission and stores a granted subscription with the effective contact phone. If permission is denied or push is unavailable, visitors can still join without notifications. When a waitlisted product changes to `ORDER` or `PRE_ORDER`, subscribed browsers receive a push alert, including when the site is closed. Admins enable alerts per device from the Admin Dashboard; subscribed admin browsers are notified about waitlist signups and submitted orders.

Push requires HTTPS (except localhost), VAPID keys configured on the backend, and browser permission. iOS users need to install the site to their Home Screen first.

## Feedback Filtering Note

The backend restricts `GET /api/v1/feedbacks?user_id=...` to `ADMIN`. Accordingly:
- The **Admin Dashboard** passes `user_id` directly to the backend.
- The **Customer Account** page loads public feedbacks and filters client-side by `user.id` for own-entry management.
