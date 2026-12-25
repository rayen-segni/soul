# Design System — Urban Concrete

All visual tokens are centralized inside [src/app/globals.css](../src/app/globals.css) using CSS custom properties and Tailwind v4 `@theme inline`. No component should hardcode brand hex values.

## Color Palette

| Role | Token | Hex | Usage |
|---|---|---|---|
| Ink Black | `--color-ink` (`--color-navy` utility alias) | `#000000` | Primary actions, headings, focus states, and active controls |
| Stone | `--color-stone` | `#D6D2CA` | Main page canvas |
| Graphite | `--color-graphite` | `#343638` | Primary body copy and borders |
| Mushroom | `--color-mushroom` | `#A69D91` | Metadata labels, references, dividers |
| Cloud White | `--color-cloud-white` | `#F5F4F0` | Product cards, forms, and tables |

Across the site, Ink Black replaces the former blue primary color for buttons, links, headings, and active controls. Administration pages use Graphite for headings, labels, table content, and action text.

Supporting derived tones:
- `--color-ink-hover`: `#1A1A1A` (hover and pressed action surfaces)
- `--color-stone-light`: `#E7E4DC` (image frames, table headers, subtle info surfaces)
- `--color-border`: `rgba(52, 54, 56, 0.14)` (hairline structural borders)
- `--color-status-danger`: `#7A2E2E` (muted burgundy errors)
- `--color-status-success`: `#284239` (muted forest slate confirmations)
- `--color-status-warning`: `#5C4B2C` (muted amber pending order badge)

## Typography

Loaded via `next/font/google` in `src/app/layout.tsx`:
- **Headings**: `Space Grotesk` (`--font-space-grotesk`), tight `-0.02em` letter-spacing.
- **Body**: `Inter` (`--font-inter`), comfortable line height, `tabular-nums` for prices and inventory quantities.
- **Logo**: Supplied pearl interlocking monogram (`public/logo/soul-monogram.jpg`), displayed in the black header, footer, and browser icon. Its black field is cropped and screen-blended against dark brand surfaces.

## Photography & Media Assets

Local media mapping is centralized in `src/config/media.ts`. The homepage hero uses `public/images/hero-atmospheric.png`, an atmospheric monochrome artwork used only on the homepage. Product media continues to support backend `image_url` values and otherwise falls back to the clothing plates in `public/images/`.

> **Note:** During frontend creation, the automated image-generation service returned HTTP 500, so art-directed architectural SVG garment plates were created in `public/images/`. Replace these files with campaign/studio photographs and update `src/config/media.ts` (or wire backend image URLs) when assets are ready.

## Shape, Spacing, and Motion

- **Corners**: Central radius scale in `globals.css`: small `6px`, control `8px`, medium `10px`, large `14px`, and extra-large `18px`. Inputs and buttons use the 8px control radius, product imagery and dropdowns use 10px, and filter dialogs use 18px. The scale keeps cards structured rather than pill-shaped.
- **Container**: `.container-editorial` (`max-width: 1360px`, responsive horizontal padding `clamp(1rem, 3vw, 2.5rem)`).
- **Motion**: Minimal CSS transitions only (`160ms` UI, `360ms` image hover scale). All transitions honor `@media (prefers-reduced-motion: reduce)`.
- **Breakpoints**: Standard Tailwind mobile-first breakpoints (`sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`).

## How to Retheme the Site

1. Edit the Urban Concrete `:root` values in `src/app/globals.css`.
2. Swap font imports in `src/app/layout.tsx` if changing typography.
3. Replace `public/logo/soul-monogram.jpg` and update `logo.mark` in `src/config/site.ts` to change the brand mark throughout the site.
