# Soul — Urban Clothing Brand Frontend

Production Next.js (App Router, TypeScript, Tailwind CSS) storefront, preorder flow, customer account portal, feedback hub, and admin dashboard for the Soul clothing brand. Connects directly to the FastAPI backend in `../backend/`.

## Technology Stack

- **Framework**: Next.js 15 (App Router, Server & Client Components)
- **Language**: TypeScript (strict mode)
- **Styling**: Tailwind CSS v4 with centralized CSS variable tokens (Urban Concrete palette)
- **Fonts**: `Space Grotesk` (headings) and `Inter` (body) via `next/font/google`
- **Validation**: Zod (aligned with backend Pydantic constraints)
- **Icons**: `lucide-react`
- **Unit Testing**: Vitest
- **Package Manager**: `pnpm`

Product cards and product details share an image-based multi-angle viewer. Admins
manage Front and Back images plus up to four optional views in the product form;
image uploads are sent to the backend's multipart product-save endpoints. The
viewer offers orbit-style directional controls that cycle through those photos;
it does not synthesize true 3D geometry or elevation views.

## Prerequisites

- Node.js 20+ (tested with Node 22)
- `pnpm` 9+ (tested with pnpm 12)
- Running FastAPI backend from `../backend/` (default `http://localhost:8000`)

## Getting Started

1. **Install dependencies**

   ```bash
   cd frontend
   pnpm install
   ```

2. **Configure environment**

   ```bash
   cp .env.example .env.local
   ```

   Update `NEXT_PUBLIC_API_BASE_URL` / `BACKEND_API_URL` if your FastAPI server runs on a different host or port. Ensure the frontend origin (e.g., `http://localhost:3000`) is listed in the backend's `CORS_ORIGINS`.

3. **Run the development server**

   ```bash
   pnpm dev
   ```

   Open `http://localhost:3000`.

## Scripts

| Command | Purpose |
|---|---|
| `pnpm dev` | Start Next.js dev server on port `3000` |
| `pnpm build` | Build production bundle |
| `pnpm start` | Start production server on port `3000` |
| `pnpm typecheck` | Run TypeScript type checks (`tsc --noEmit`) |
| `pnpm lint` | Run ESLint |
| `pnpm test` | Run Vitest unit tests |

## Documentation

- [Architecture & Sizing Algorithm](docs/architecture.md)
- [Design System (Urban Concrete)](docs/design-system.md)
- [API Integration & Auth Proxy](docs/api-integration.md)
- [SEO & Performance](docs/seo.md)
- [Reusable Components](docs/components.md)
