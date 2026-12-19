# SEO & Performance Strategy

## Metadata API

- Global defaults, `metadataBase`, `title.template`, Open Graph, and Twitter/X cards are configured in `src/app/layout.tsx`.
- Public routes (`/`, `/shop`, `/products/[productId]`, `/about`, `/feedback`, `/contact`) define unique titles, descriptions, and canonical URLs.
- Private, auth, and transactional routes (`/login`, `/register`, `/account`, `/admin`, `/preorder`) set `robots: { index: false, follow: false }`.

## Sitemap & Robots

- `src/app/sitemap.ts` generates a dynamic XML sitemap combining static public pages with active products fetched from `GET /api/v1/products`.
- `src/app/robots.ts` allows public catalog routes and disallows `/account`, `/admin`, `/api/`, `/preorder`, `/login`, and `/register`.

## Product Structured Data (JSON-LD)

`src/app/(store)/products/[productId]/page.tsx` emits valid `schema.org/Product` JSON-LD using **only real backend data**:
- `name`, `sku` (`reference`), `description`, `image`, `offers.price`, `offers.priceCurrency`.
- `offers.availability` accurately reflects `https://schema.org/PreOrder` when `is_active && quantity > 0`, otherwise `https://schema.org/OutOfStock`.
- No fabricated ratings, review counts, or discounts are emitted.

## Core Web Vitals & Accessibility

- Fonts (`Space Grotesk`, `Inter`) use `next/font/google` with `display: "swap"` to eliminate layout shift and render blocking.
- Public catalog and product detail content render via Server Components so search engines receive full HTML immediately without client-side auth blocking.
- Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<article>`, `<footer>`), skip-to-content link, visible `:focus-visible` outlines, accessible labels (`aria-invalid`, `aria-describedby`, `role="radiogroup"`), and WCAG-conscious contrast (`Graphite` on `Cloud White`/`Stone`, `Cloud White` on `Deep Navy`).
