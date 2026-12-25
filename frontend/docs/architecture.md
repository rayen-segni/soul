# Frontend Architecture

## Overview

The Soul frontend is a **Next.js App Router** application built with **TypeScript**, **React 19**, and **Tailwind CSS v4**. It acts as the storefront, preorder flow, customer account portal, feedback hub, and protected admin dashboard for the FastAPI backend in `../backend/`.

## Directory Organization

```text
frontend/
├── public/
│   ├── images/          # Homepage atmospheric artwork and replaceable product/editorial imagery
│   └── logo/            # White and navy S mark SVGs
├── src/
│   ├── app/
│   │   ├── (store)/     # Public SSR storefront routes (/, /shop, /products/[id], /about, /feedback, /contact)
│   │   ├── (auth)/      # Authentication routes (/login, /register)
│   │   ├── account/     # Server-protected customer area
│   │   ├── admin/       # Server-protected ADMIN dashboard
│   │   ├── preorder/    # Authenticated and guest preorder flow
│   │   ├── api/         # Same-origin BFF Route Handlers (/api/session/*, /api/proxy/*)
│   │   ├── globals.css  # Centralized Soul monochrome design tokens
│   │   ├── layout.tsx   # Root layout, Google Fonts, AuthProvider
│   │   ├── sitemap.ts   # Dynamic XML sitemap
│   │   └── robots.ts    # Crawler directives
│   ├── components/      # Reusable layout, product, order, feedback, and UI components
│   ├── features/        # Stateful domain feature views (auth, account, admin)
│   ├── lib/
│   │   ├── api/         # Server and client API layers + error normalization
│   │   ├── auth/        # HttpOnly cookie session utilities
│   │   ├── utils/       # Formatting and size recommendation engine (+ unit tests)
│   │   └── validation/  # Zod schemas aligned with backend Pydantic rules
│   ├── config/          # Site config, media mapping, and sizing profile matrix
│   └── types/           # TypeScript types mirroring backend schemas
└── docs/
```

## Architecture Diagram

```mermaid
flowchart TD
    Browser["Browser (Client Components)"]
    RSC["Next.js Server Components"]
    BFF["Next.js Route Handlers (/api/session/* & /api/proxy/*)"]
    Cookie["HttpOnly Session Cookie (soul_session_token)"]
    FastAPI["FastAPI Backend (/api/v1)"]
    DB["PostgreSQL"]

    RSC -->|"serverBackendGet()"| FastAPI
    RSC -->|"getServerCurrentUser()"| Cookie
    Browser -->|"authApi / productsApi / ordersApi"| BFF
    BFF <-->|"Read / Set / Clear JWT"| Cookie
    BFF -->|"Authorization: Bearer <jwt>"| FastAPI
    FastAPI --> DB
```

## Server vs. Client Components

- **Server Components (default)**: Homepage, Shop initial render, Product detail SSR + JSON-LD, About, Contact, Feedback initial render, `account/page.tsx` and `admin/page.tsx` route guards, `sitemap.ts`.
- **Client Components (`"use client"`)**: Header mobile menu & logout, interactive catalog filtering/sorting/pagination, product gallery & variant selector, `SizeRecommendationTool`, `PreorderClient`, auth forms, `FeedbackSection`, `AccountDashboard`, and `AdminDashboard`.

## Authentication Architecture

Rather than storing JWTs in `localStorage` or exposing them to browser JavaScript, `/api/session/login` and `/api/session/register` exchange credentials with FastAPI and store the returned `access_token` inside an **`HttpOnly; SameSite=Lax`** cookie (`soul_session_token`).

- Set `AUTH_COOKIE_SECURE=true` in `.env` when running behind HTTPS in production.
- Authenticated Server Components read the cookie via `getServerCurrentUser()`.
- Authenticated Client Components send same-origin requests to `/api/proxy/*`, which attaches `Authorization: Bearer <token>` on the server side and clears the cookie automatically if FastAPI responds with `401`.

## Size Recommendation Algorithm & Limitations

Implemented in `src/lib/utils/size-recommendation.ts` with configuration in `src/config/sizing.ts`.

### How It Works

1. Validates numeric bounds (`heightCm`: 140–215 cm, `weightKg`: 35–160 kg).
2. Normalizes the product's `available_sizes` against standard tokens (`XS`, `S`, `M`, `L`, `XL`), preserving the product's original casing.
3. Scores height and weight independently against the active `SizingProfileConfig` range midpoints (`inferSizingProfile` selects outerwear, tops, bottoms, or default).
4. Rejects divergent inputs whose height and weight fall 3 or more brackets apart instead of producing a misleading suggestion.
5. Combines height (`0.4` weight) and weight (`0.6` weight) into a target size index, applies optional `fitIndexOffset` (`slim`: +1, `oversized`: -1, `regular`: 0), and returns the ideal size **only if available on that product**. Otherwise, selects the closest available standard size (sizing up on ties).

### Limitations

- Initial ranges are provisional baseline estimates based solely on height and weight. They do **not** account for chest, waist, shoulder, torso length, fabric stretch, or personal layering preference.
- Non-standard or one-size labels (e.g., `OneSize`) return `status: "unavailable"`.
- Replacing `BASE_RANGES` and adding `chestCm`/`waistCm` charts inside `src/config/sizing.ts` upgrades accuracy without touching any React component.
