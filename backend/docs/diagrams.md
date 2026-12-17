# Architecture & Workflow Diagrams

## A. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS {
        uuid id PK
        varchar first_name
        varchar last_name
        int age
        varchar phone UK
        text home_address
        varchar role
        varchar password_hash
        boolean is_active
        int token_version
        timestamptz created_at
        timestamptz updated_at
    }

    PRODUCTS {
        uuid id PK
        varchar reference UK
        varchar name
        numeric unit_price
        int quantity
        jsonb available_colors
        jsonb available_sizes
        text description
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    ORDERS {
        uuid id PK
        uuid user_id FK
        uuid product_id FK
        int quantity
        numeric unit_price
        numeric total_price
        varchar selected_color
        varchar selected_size
        varchar customer_first_name
        varchar customer_last_name
        int customer_age
        varchar customer_phone
        text delivery_address
        varchar status
        timestamptz created_at
        timestamptz updated_at
    }

    FEEDBACKS {
        uuid id PK
        uuid user_id FK
        uuid product_id FK
        text content
        int rating
        timestamptz created_at
        timestamptz updated_at
    }

    USERS ||--o{ ORDERS : "places (optional, SET NULL on delete)"
    PRODUCTS ||--o{ ORDERS : "ordered in (RESTRICT on delete)"
    USERS ||--o{ FEEDBACKS : "submits (optional, SET NULL on delete)"
    PRODUCTS ||--o{ FEEDBACKS : "receives (optional, SET NULL on delete)"
```

## B. Application Architecture Diagram

```mermaid
flowchart TD
    FE["Frontend Application"]
    API["FastAPI API Layer (app/api/v1)"]
    AUTH["Authentication & Authorization (app/core/dependencies.py)"]
    SVC["Service Layer (app/services)"]
    REPO["Repository Layer (app/repositories)"]
    PSY["Psycopg 3 AsyncConnectionPool (app/db/connection.py)"]
    DB["PostgreSQL Database"]

    FE --> API
    API --> AUTH
    AUTH --> SVC
    SVC --> REPO
    REPO --> PSY
    PSY --> DB
```

## C. Authentication Sequence Diagram

```mermaid
sequenceDiagram
    actor Client as Frontend Client
    participant AuthAPI as FastAPI Auth Router
    participant AuthSvc as AuthService
    participant UserRepo as UserRepository
    participant Sec as Security (Argon2 + JWT)
    participant DB as PostgreSQL

    Client->>AuthAPI: POST /api/v1/auth/login (phone, password)
    AuthAPI->>AuthSvc: login(payload)
    AuthSvc->>UserRepo: get_by_phone_with_password(phone)
    UserRepo->>DB: SELECT ... FROM users WHERE phone = %s
    DB-->>UserRepo: user row (with password_hash, role, token_version)
    UserRepo-->>AuthSvc: user dict
    AuthSvc->>Sec: verify_password(password, password_hash)
    Sec-->>AuthSvc: valid = true
    AuthSvc->>Sec: create_access_token(user_id, role, token_version)
    Sec-->>AuthSvc: signed JWT + expires_in
    AuthSvc-->>AuthAPI: TokenResponse
    AuthAPI-->>Client: 200 OK (access_token, user)

    Client->>AuthAPI: GET /api/v1/auth/me (Authorization: Bearer token)
    AuthAPI->>Sec: decode_access_token(token)
    Sec-->>AuthAPI: claims (sub, role, tv)
    AuthAPI->>UserRepo: get_by_id(sub)
    UserRepo->>DB: SELECT ... FROM users WHERE id = %s
    DB-->>UserRepo: active user matching role and tv
    AuthAPI-->>Client: 200 OK (UserResponse)
```

## D. Order Creation Sequence Diagram

```mermaid
sequenceDiagram
    actor AuthUser as Authenticated User
    actor Guest as Guest Visitor
    participant OrdersAPI as FastAPI Orders Router
    participant OrderSvc as OrderService
    participant ProdRepo as ProductRepository
    participant OrderRepo as OrderRepository
    participant DB as PostgreSQL

    AuthUser->>OrdersAPI: POST /api/v1/orders (Bearer JWT, product_id, qty, delivery_address)
    OrdersAPI->>OrderSvc: create_authenticated_order(payload, current_user)
    Note over OrderSvc: Customer snapshot taken from current_user

    Guest->>OrdersAPI: POST /api/v1/orders/guest (product_id, qty, customer snapshot)
    OrdersAPI->>OrderSvc: create_guest_order(payload)
    Note over OrderSvc: user_id = NULL, snapshot taken from payload.customer

    OrderSvc->>DB: BEGIN TRANSACTION
    OrderSvc->>ProdRepo: get_by_id_for_update(product_id)
    ProdRepo->>DB: SELECT ... FROM products WHERE id = %s FOR UPDATE
    DB-->>ProdRepo: locked product row
    OrderSvc->>OrderSvc: Validate is_active, color, size, quantity >= requested
    OrderSvc->>OrderSvc: Compute total_price = unit_price * quantity
    OrderSvc->>ProdRepo: deduct_quantity(product_id, quantity)
    ProdRepo->>DB: UPDATE products SET quantity = quantity - %s WHERE id = %s
    OrderSvc->>OrderRepo: create(order snapshot)
    OrderRepo->>DB: INSERT INTO orders (...) RETURNING *
    OrderSvc->>DB: COMMIT TRANSACTION
    OrderSvc-->>OrdersAPI: OrderResponse
    OrdersAPI-->>AuthUser: 201 Created
    OrdersAPI-->>Guest: 201 Created
```

## E. Authorization Diagram

```mermaid
flowchart LR
    GUEST["GUEST (Unauthenticated)"]
    USER["USER (Authenticated Role)"]
    ADMIN["ADMIN (Authenticated Role)"]

    GUEST --> G1["Register & Login (/auth/register, /auth/login)"]
    GUEST --> G2["Browse & Search Active Products (GET /products)"]
    GUEST --> G3["Submit Guest Preorder (POST /orders/guest)"]
    GUEST --> G4["Read Public Feedbacks & Submit Anonymous Feedback"]

    USER --> U1["All GUEST capabilities"]
    USER --> U2["View & Update Own Profile (/auth/me, GET/PATCH /users/self)"]
    USER --> U3["Create & View Own Orders (POST/GET /orders)"]
    USER --> U4["Create, Update, Delete Own Feedbacks"]

    ADMIN --> A1["All USER capabilities"]
    ADMIN --> A2["Full Users CRUD & Role Management (/users)"]
    ADMIN --> A3["Full Products CRUD & Inactive Visibility (/products)"]
    ADMIN --> A4["List All Orders, Update Status, Delete Orders (/orders)"]
    ADMIN --> A5["Filter Feedbacks by user_id & Moderate Any Feedback"]
```
