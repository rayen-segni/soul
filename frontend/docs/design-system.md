# Design System — Urban Concrete

All visual tokens are centralized inside [src/app/globals.css](../src/app/globals.css) using CSS custom properties and Tailwind v4 `@theme inline`. No component should hardcode brand hex values.

## Color Palette

| Role | Token | Hex | Usage |
|---|---|---|---|
| Primary | `--color-navy` | `#263746` | Header, footer, primary buttons, headings, active controls |
| Background | `--color-stone` | `#D6D2CA` | Main page canvas atmosphere |
| Accent | `--color-dusty-blue` | `#8999A5` | Active indicators, subtle highlights |
| Text | `--color-graphite` | `#343638` | Primary body copy and borders |
| Secondary | `--color-mushroom` | `#A69D91` | Metadata labels, references, dividers |
| Cards | `--color-cloud-white` | `#F5F4F0` | Product cards, forms, tables *(provisional — centralized in `globals.css`)* |

Supporting derived tones:
- `--color-stone-light`: `#E7E4DC` (image frames, table headers, subtle info surfaces)
- `--color-border`: `rgba(52, 54, 56, 0.14)` (hairline structural borders)
- `--color-status-danger`: `#7A2E2E` (muted burgundy errors)
- `--color-status-success`: `#284239` (muted forest slate confirmations)
- `--color-status-warning`: `#5C4B2C` (muted amber pending order badge)

## Typography

Loaded via `next/font/google` in `src/app/layout.tsx`:
- **Headings**: `Space Grotesk` (`--font-space-grotesk`), tight `-0.02em` letter-spacing.
- **Body**: `Inter` (`--font-inter`), comfortable line height, `tabular-nums` for prices and inventory quantities.
- **Logo**: White geometric S mark (`public/logo/soul-logo-white.svg`). Drop in the official brand logo SVG at the same path to replace globally.

## Photography & Media Assets

Because the backend `products` table does not yet store image URLs, local media mapping is centralized in `src/config/media.ts` pointing to cohesive Urban Concrete SVG plates in `public/images/` (`hero-editorial.svg`, `brand-editorial.svg`, `product-jacket.svg`, `product-hoodie.svg`, `product-denim.svg`, `product-tee.svg`).

> **Note:** During frontend creation, the automated image-generation service returned HTTP 500, so art-directed architectural SVG garment plates were created in `public/images/`. Replace these files with campaign/studio photographs and update `src/config/media.ts` (or wire backend image URLs) when assets are ready.

## Shape, Spacing, and Motion

- **Corners**: Sharp `0px` (`rounded-none`) on cards, panels, and media; `2px` (`rounded-xs`) on form inputs and buttons. No pill-card templates or drop-shadow bloat.
- **Container**: `.container-editorial` (`max-width: 1360px`, responsive horizontal padding `clamp(1rem, 3vw, 2.5rem)`).
- **Motion**: Minimal CSS transitions only (`160ms` UI, `360ms` image hover scale). All transitions honor `@media (prefers-reduced-motion: reduce)`.
- **Breakpoints**: Standard Tailwind mobile-first breakpoints (`sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`).

## How to Retheme the Site

1. Edit `:root` hex values in `src/app/globals.css`.
2. Swap font imports in `src/app/layout.tsx` if changing typography.
3. Replace `public/logo/soul-logo-white.svg` and `public/logo/soul-logo-navy.svg` with final brand marks.
