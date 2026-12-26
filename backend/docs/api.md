# Soul Clothing Brand REST API — Frontend Integration Guide

Base URL (local development): `http://localhost:8000`  
API Prefix: `/api/v1`  
Interactive Docs: `/docs` (Swagger UI) and `/redoc` (ReDoc)

---

## General Conventions

### Authentication Header

Protected endpoints require a Bearer JWT obtained from `POST /api/v1/auth/login`:

```http
Authorization: Bearer <access_token>
```

### Standard Error Payload

```json
{
  "detail": "Insufficient permissions",
  "code": "forbidden"
}
```

Validation errors (`422`) include an `errors` array describing invalid fields:

```json
{
  "detail": "Validation error",
  "code": "validation_error",
  "errors": [
    {
      "type": "greater_than",
      "loc": ["body", "quantity"],
      "msg": "Input should be greater than 0"
    }
  ]
}
```

### HTTP Status Codes

| Status | Meaning |
|---|---|
| `200` | Request succeeded |
| `201` | Resource created |
| `204` | Resource deleted (empty body) |
| `400` | Business rule violation (insufficient stock, inactive product, invalid option/transition) |
| `401` | Missing, expired, invalid, or revoked JWT |
| `403` | Authenticated user lacks required role or ownership |
| `404` | Resource not found (also returned when a user requests another customer's private order) |
| `409` | Uniqueness or referential conflict (duplicate phone/reference, deleting ordered product) |
| `422` | Request schema or parameter validation failed |
| `500` | Internal server error |

### Pagination Envelope

All list endpoints return:

```json
{
  "items": [],
  "total": 42,
  "page": 1,
  "page_size": 20,
  "pages": 3
}
```

---

## Frontend Integration Workflows

### 1. Register
Call `POST /api/v1/auth/register` with `first_name`, `last_name`, `age` (13-120), `phone`, `home_address`, and `password` (min 8 chars). Public registration always assigns `role: "USER"`.

### 2. Log In
Call `POST /api/v1/auth/login` with `phone` and `password`. The response contains `access_token`, `token_type` (`"bearer"`), `expires_in` (seconds), and `user`.

### 3. Store and Send the JWT
Store `access_token` in your frontend auth state (or secure client storage) and attach it to subsequent requests:
```ts
fetch("/api/v1/auth/me", {
  headers: {
    "Authorization": `Bearer ${accessToken}`,
    "Content-Type": "application/json",
  },
});
```

### 4. Access Protected Endpoints
Call `GET /api/v1/auth/me` on app initialization to verify the stored token and hydrate the current user profile (`id`, `role`, `first_name`, etc.).

### 5. Create an Authenticated Order
Call `POST /api/v1/orders` with the Bearer token. Send `product_id`, `quantity`, optional `selected_color`/`selected_size`, `delivery_address`, and the optional `delivery_number` override. The backend reads customer identity from the account and computes `unit_price` and `total_price` on the server.

### 6. Create a Guest Order
Call `POST /api/v1/orders/guest` without an `Authorization` header. Provide `product_id`, `quantity`, optional `selected_color`/`selected_size`, and a `customer` object (`first_name`, `last_name`, `age`, `phone`, `delivery_address`).

### 7. Browse Products
Call `GET /api/v1/products?page=1&page_size=20` (no authentication required). Only `is_active: true` products are returned to public visitors.

### 8. Search and Filter Products
Combine query parameters on `GET /api/v1/products`, e.g.:
`GET /api/v1/products?search=hoodie&color=Black&size=L&min_price=80&max_price=200&sort_by=unit_price&sort_order=asc`

### 9. Retrieve Order History
Authenticated users call `GET /api/v1/orders` (returns only their own orders) and `GET /api/v1/orders/{order_id}`. Guests cannot retrieve order history.

### 10. Submit Feedback
Call `POST /api/v1/feedbacks` without `Authorization` to submit anonymous feedback (`is_anonymous: true`), or with `Authorization: Bearer <token>` to link the feedback to the signed-in user.

### 11. Handle Authorization Errors
- On `401`: Clear the stored token and redirect/prompt the user to log in again (also occurs if an admin changed the user's role or deactivated the account).
- On `403`: Display an insufficient-permissions notice and hide admin-only UI controls when `user.role !== "ADMIN"`.
- On `404`: Show a not-found state (used for missing items and non-owned private orders).

---

## Endpoint Reference

### Health

#### `GET /health`
- **Auth**: Public
- **Response `200`**:
```json
{
  "status": "healthy",
  "database": "ok"
}
```

---

### Authentication

#### `POST /api/v1/auth/register`
- **Auth**: Public (`GUEST`)
- **Request Body**:
```json
{
  "first_name": "Amira",
  "last_name": "Ben Ali",
  "age": 24,
  "phone": "+21620123456",
  "home_address": "12 Avenue Habib Bourguiba, Tunis",
  "password": "MySecurePass123!"
}
```
- **Response `201`**:
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "first_name": "Amira",
  "last_name": "Ben Ali",
  "age": 24,
  "phone": "+21620123456",
  "home_address": "12 Avenue Habib Bourguiba, Tunis",
  "role": "USER",
  "is_active": true,
  "created_at": "2026-12-17T10:00:00Z",
  "updated_at": "2026-12-17T10:00:00Z"
}
```
- **Error `409`**: `{"detail": "A user with this phone number already exists.", "code": "conflict"}`
- **Business Rules**: `role` cannot be passed; phone is normalized and must be unique (8-15 digits, optional leading `+`).

#### `POST /api/v1/auth/login`
- **Auth**: Public (`GUEST`)
- **Request Body**:
```json
{
  "phone": "+21620123456",
  "password": "MySecurePass123!"
}
```
- **Response `200`**:
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "expires_in": 3600,
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "first_name": "Amira",
    "last_name": "Ben Ali",
    "age": 24,
    "phone": "+21620123456",
    "home_address": "12 Avenue Habib Bourguiba, Tunis",
    "role": "USER",
    "is_active": true,
    "created_at": "2026-12-17T10:00:00Z",
    "updated_at": "2026-12-17T10:00:00Z"
  }
}
```
- **Error `401`**: `{"detail": "Invalid phone number or password", "code": "unauthorized"}`

#### `GET /api/v1/auth/me`
- **Auth**: Required (`USER` or `ADMIN`)
- **Response `200`**: `UserResponse` object.
- **Error `401`**: `{"detail": "Authentication credentials were not provided", "code": "unauthorized"}`

---

### Users

#### `POST /api/v1/users`
- **Auth**: Required (`ADMIN`)
- **Request Body**:
```json
{
  "first_name": "Nour",
  "last_name": "Haddad",
  "age": 29,
  "phone": "+21655123456",
  "home_address": "4 Rue de Rome, Tunis",
  "password": "StrongPassword123!",
  "role": "USER",
  "is_active": true
}
```
- **Response `201`**: `UserResponse`
- **Errors**: `401` unauthenticated, `403` non-admin, `409` duplicate phone.

#### `GET /api/v1/users`
- **Auth**: Required (`ADMIN`)
- **Query Params**: `role` (`ADMIN`|`USER`), `is_active` (`bool`), `page` (`>=1`), `page_size` (`1..100`)
- **Response `200`**: `PaginatedResponse[UserResponse]`
- **Errors**: `401` unauthenticated, `403` non-admin.

#### `GET /api/v1/users/{user_id}`
- **Auth**: Required (`ADMIN` any user, `USER` self only)
- **Path Params**: `user_id` (`UUID`)
- **Response `200`**: `UserResponse`
- **Errors**: `401` unauthenticated, `403` accessing another user's ID, `404` not found.

#### `PATCH /api/v1/users/{user_id}`
- **Auth**: Required (`ADMIN` any user & all fields; `USER` self only, cannot set `role` or `is_active`)
- **Path Params**: `user_id` (`UUID`)
- **Request Body** (all fields optional):
```json
{
  "home_address": "99 Updated Street, Tunis"
}
```
- **Response `200`**: `UserResponse`
- **Business Rules**: Changing `role`, `is_active`, or `password` increments `token_version`, revoking previously issued tokens.
- **Errors**: `401`, `403` (editing another user or privilege escalation), `404`, `409` duplicate phone.

#### `DELETE /api/v1/users/{user_id}`
- **Auth**: Required (`ADMIN`)
- **Path Params**: `user_id` (`UUID`)
- **Response `204`**: Empty body.
- **Business Rules**: Historical orders and feedbacks are preserved with `user_id = NULL`.
- **Errors**: `401`, `403`, `404`.

---

### Products

#### `POST /api/v1/products`
- **Auth**: Required (`ADMIN`)
- **Request Body**:
```json
{
  "reference": "SOUL-HD-001",
  "name": "Heavyweight Oversized Hoodie",
  "unit_price": "149.00",
  "quantity": 50,
  "available_colors": ["Black", "Sand", "Olive"],
  "available_sizes": ["S", "M", "L", "XL"],
  "description": "480gsm combed organic cotton oversized hoodie.",
  "is_active": true,
  "order_type": "PRE_ORDER",
  "is_customizable": true,
  "customization_opens_at": null
}
```
- **Response `201`**: `ProductResponse`
- Product responses include `images`, an angle-ordered list of `{ "angle", "url" }`
  entries. The existing `image_url` field remains the front-image value for older
  clients and products.
- The JSON-only create/update endpoints remain available for older clients; the
  admin product form uses the multipart endpoints below to validate the required
  Front and Back images.
- **Order Types**: `PRE_ORDER` and `ORDER` use the existing order flow; `WAITLIST` accepts interest signups without reserving inventory or exposing price.
- **Customization**: Only `WAITLIST` products may set `is_customizable` to `false`. A scheduled opening date is required in that state; the date is informational and the product stays hidden until an admin manually enables customization.
- **Errors**: `401`, `403`, `409` duplicate reference, `422` invalid price/quantity/lists or customization settings.

#### `POST /api/v1/products/with-images` and `PATCH /api/v1/products/{product_id}/with-images`
- **Auth**: Required (`ADMIN`)
- **Content-Type**: `multipart/form-data`
- **Fields**: `product_data` is the corresponding create/update request as JSON;
  each `images` upload is paired by position with an `angles` value (`front`,
  `back`, `left`, `right`, `detail`, or `additional`). Updates may include repeated
  `removed_angles` values. Unchanged existing images are preserved.
- **Image Rules**: Front and Back are required after the update; at most six unique
  angles are allowed. Each file must be JPEG, PNG, WEBP, or GIF and fit within
  `MAX_PICTURE_SIZE_BYTES` (5 MiB by default).
- **Response**: `ProductResponse`. Image files are stored below
  `PICTURES_DIR/<product UUID>/` and served through `/pcitures/<product UUID>/<file>`.
- **Errors**: `400` invalid image operation or missing required view, `401`, `403`,
  `404`, `413` image too large, `422` malformed fields or image data.

#### `GET /api/v1/products`
- **Auth**: Public (`GUEST`, `USER`, `ADMIN`)
- **Query Params**:
  - `search`: matches `name`, `reference`, or `description` (case-insensitive)
  - `reference`: exact reference match (case-insensitive)
  - `min_price`, `max_price`: numeric bounds (`>= 0`)
  - `color`: case-insensitive match inside `available_colors`
  - `size`: case-insensitive match inside `available_sizes`
  - `include_inactive`: boolean (`ADMIN` only; non-admins receive `403`)
  - `sort_by`: `created_at` | `unit_price` | `name` | `quantity`
  - `sort_order`: `asc` | `desc`
  - `page`, `page_size`
- **Response `200`**: `PaginatedResponse[ProductResponse]`
- **Public Waitlist Data**: `unit_price` is `null` and inventory quantity is hidden for waitlist products. While customization is disabled, product details, description, color, and size options are hidden; the opening date remains visible on the catalog card.
- **Errors**: `400` (`min_price > max_price`), `403` (`include_inactive=true` by non-admin).

#### `GET /api/v1/products/{product_id}`
- **Auth**: Public (inactive products visible only to `ADMIN`)
- **Path Params**: `product_id` (`UUID`)
- **Response `200`**: `ProductResponse`
- **Error `404`**: Product not found or inactive for non-admin.
- **Hidden Waitlist**: Public detail requests return `404` while a waitlist product's customization is disabled; administrators retain access.

#### `PATCH /api/v1/products/{product_id}`
- **Auth**: Required (`ADMIN`)
- **Path Params**: `product_id` (`UUID`)
- **Request Body** (partial):
```json
{
  "unit_price": "159.00",
  "quantity": 35,
  "is_active": true,
  "order_type": "WAITLIST",
  "is_customizable": false,
  "customization_opens_at": "2027-01-15"
}
```
- **Response `200`**: `ProductResponse`
- **Errors**: `400` invalid order/customization transition, `401`, `403`, `404`, `409`.

#### `DELETE /api/v1/products/{product_id}`
- **Auth**: Required (`ADMIN`)
- **Path Params**: `product_id` (`UUID`)
- **Response `204`**: Empty body.
- **Errors**: `401`, `403`, `404`, `409` if product is referenced by existing orders (`"Cannot delete product with existing orders; deactivate it instead."`).

### Waitlist

#### `POST /api/v1/waitlist`
- **Auth**: Public; an authenticated user's ID is attached when available.
- **Request Body**: `product_id`, `first_name`, `last_name`, `phone` (the number to call for delivery), optional `selected_color` and `selected_size`.
- **Response `201`**: Waitlist entry confirmation, including the effective `delivery_number`.
- **Business Rules**: Accepts only active `WAITLIST` products. It does not collect payment, require a delivery address, or reserve stock. For signed-in users, a number different from their saved phone is stored as `delivery_number`; the response always includes the effective delivery number.
- **Errors**: `400` product is not a waitlist item or invalid variant, `404` product not found, `422`.

#### `GET /api/v1/waitlist`
- **Auth**: Required (`ADMIN`)
- **Query Params**: `product_id` (`UUID`), `page`, `page_size`
- **Response `200`**: `PaginatedResponse[WaitlistEntryResponse]`
- **Errors**: `401`, `403`.

---

### Orders

#### `POST /api/v1/orders`
- **Auth**: Required (`USER` or `ADMIN`)
- **Request Body**:
```json
{
  "product_id": "a9d9a4a1-2e5c-4b22-91ab-8d6c88a7f111",
  "quantity": 2,
  "selected_color": "Black",
  "selected_size": "L",
  "delivery_number": "+21620123456",
  "delivery_address": "24 Rue de Marseille, Tunis"
}
```
- `delivery_number` is optional for API compatibility; when omitted, the saved account phone is used. If it matches the saved phone, no override is stored.
- **Response `201`**:
```json
{
  "id": "b1c2d3e4-f5a6-47b8-89c0-1234567890ab",
  "user_id": "550e8400-e29b-41d4-a716-446655440000",
  "product_id": "a9d9a4a1-2e5c-4b22-91ab-8d6c88a7f111",
  "quantity": 2,
  "unit_price": "149.00",
  "total_price": "298.00",
  "selected_color": "Black",
  "selected_size": "L",
  "customer_first_name": "Amira",
  "customer_last_name": "Ben Ali",
  "customer_age": 24,
  "customer_phone": "+21620123456",
  "delivery_number": "+21620123456",
  "delivery_address": "24 Rue de Marseille, Tunis",
  "status": "PENDING",
  "order_type": "PRE_ORDER",
  "created_at": "2026-12-17T10:15:00Z",
  "updated_at": "2026-12-17T10:15:00Z"
}
```
- **Business Rules**: Creates type `PRE_ORDER` by default. Uses row locking (`FOR UPDATE`), deducts stock atomically, snapshots user profile, and computes `total_price` server-side.
- **Errors**: `400` (inactive, bad color/size, insufficient quantity), `401`, `404` product not found, `422`.

#### `POST /api/v1/orders/admin`
- **Auth**: Required (`ADMIN`)
- **Purpose**: Create an order for a walk-in or guest customer using manually entered customer details.
- **Request Body**: `product_id`, `quantity`, `order_type` (`PRE_ORDER` | `WAITLIST` | `ORDER`), optional `selected_color`/`selected_size`, and `customer` (`first_name`, `last_name`, `age`, `phone`, `delivery_address`).
- **Response `201`**: `OrderResponse` with `"user_id": null`.
- **Business Rules**: `WAITLIST` does not reserve stock. `PRE_ORDER` and `ORDER` reserve stock atomically and fail if inventory is insufficient. Pricing is calculated server-side.
- **Errors**: `400`, `401`, `403`, `404`, `422`.

#### `POST /api/v1/orders/guest`
- **Auth**: Public (`GUEST`)
- **Request Body**:
```json
{
  "product_id": "a9d9a4a1-2e5c-4b22-91ab-8d6c88a7f111",
  "quantity": 1,
  "selected_color": "Black",
  "selected_size": "M",
  "customer": {
    "first_name": "John",
    "last_name": "Doe",
    "age": 25,
    "phone": "+21620999888",
    "delivery_address": "15 Avenue de Paris, Sousse"
  }
}
```
- **Response `201`**: Same `OrderResponse` shape with `"user_id": null`; the guest phone is also the delivery number.
- **Errors**: `400`, `404`, `422`.

#### `GET /api/v1/orders`
- **Auth**: Required (`ADMIN` sees all orders; `USER` sees only their own orders)
- **Query Params**: `status` (`PENDING`|`CONFIRMED`|`CANCELLED`|`COMPLETED`), `order_type` (`PRE_ORDER`|`WAITLIST`|`ORDER`), `product_id` (`UUID`), `user_id` (`UUID`, `ADMIN` only), `page`, `page_size`
- **Response `200`**: `PaginatedResponse[OrderResponse]`
- **Errors**: `401`, `403` (non-admin filtering by another `user_id`).

#### `GET /api/v1/orders/{order_id}`
- **Auth**: Required (`ADMIN` any order; `USER` own orders only)
- **Path Params**: `order_id` (`UUID`)
- **Response `200`**: `OrderResponse`
- **Errors**: `401`, `404` (returned for missing orders, other users' orders, and guest orders for non-admins).

#### `PATCH /api/v1/orders/{order_id}`
- **Auth**: Required (`ADMIN`)
- **Path Params**: `order_id` (`UUID`)
- **Request Body**:
```json
{
  "status": "CONFIRMED",
  "order_type": "ORDER",
  "delivery_address": "Updated Delivery Street, Tunis"
}
```
- **Response `200`**: `OrderResponse`
- **Business Rules**: Administrators may change an order's type and status. `WAITLIST` never reserves stock; `PRE_ORDER` and `ORDER` reserve stock unless cancelled. Changes that begin reserving stock require sufficient inventory; changes that stop reserving stock restore it.
- **Errors**: `400`, `401`, `403`, `404`.

#### `DELETE /api/v1/orders/{order_id}`
- **Auth**: Required (`ADMIN`)
- **Path Params**: `order_id` (`UUID`)
- **Response `204`**: Empty body (restores product stock if order was not `CANCELLED`).
- **Errors**: `401`, `403`, `404`.

---

### Feedbacks

#### `POST /api/v1/feedbacks`
- **Auth**: Optional (`GUEST` creates anonymous feedback with `user_id: null`; `USER`/`ADMIN` links `user_id`)
- **Request Body**:
```json
{
  "product_id": "a9d9a4a1-2e5c-4b22-91ab-8d6c88a7f111",
  "content": "Amazing fabric weight and super clean stitching.",
  "rating": 5
}
```
- **Response `201`**:
```json
{
  "id": "c7d8e9f0-1122-4333-8444-556677889900",
  "user_id": null,
  "product_id": "a9d9a4a1-2e5c-4b22-91ab-8d6c88a7f111",
  "content": "Amazing fabric weight and super clean stitching.",
  "rating": 5,
  "is_anonymous": true,
  "created_at": "2026-12-17T10:30:00Z",
  "updated_at": "2026-12-17T10:30:00Z"
}
```
- **Errors**: `401` (if invalid Bearer header provided), `404` referenced product not found, `422`.

#### `GET /api/v1/feedbacks`
- **Auth**: Public (`user_id` query filter requires `ADMIN`)
- **Query Params**: `product_id`, `user_id` (`ADMIN` only), `rating` (`1..5`), `page`, `page_size`
- **Response `200`**: `PaginatedResponse[FeedbackResponse]`
- **Error `403`**: Non-admin passed `user_id`.

#### `GET /api/v1/feedbacks/{feedback_id}`
- **Auth**: Public
- **Path Params**: `feedback_id` (`UUID`)
- **Response `200`**: `FeedbackResponse`
- **Error `404`**: Feedback not found.

#### `PATCH /api/v1/feedbacks/{feedback_id}`
- **Auth**: Required (`ADMIN` any feedback; `USER` own feedback only)
- **Path Params**: `feedback_id` (`UUID`)
- **Request Body**:
```json
{
  "content": "Updated review after wearing it for a week.",
  "rating": 5
}
```
- **Response `200`**: `FeedbackResponse`
- **Errors**: `401`, `403`, `404`.

#### `DELETE /api/v1/feedbacks/{feedback_id}`
- **Auth**: Required (`ADMIN` any feedback; `USER` own feedback only)
- **Path Params**: `feedback_id` (`UUID`)
- **Response `204`**: Empty body.
- **Errors**: `401`, `403`, `404`.
