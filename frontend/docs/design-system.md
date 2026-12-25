# Design System — Soul Monochrome

All visual tokens are centralized inside [src/app/globals.css](../src/app/globals.css) using CSS custom properties and Tailwind v4 `@theme inline`. No component should hardcode brand hex values.

## Color Palette

| Role | Token | Hex | Usage |
|---|---|---|---|
| Primary ink | `--color-navy` | `#141312` | Header, footer, primary buttons, headings, active controls |
| Warm stone | `--color-stone` | `#E2DED6` | Main page canvas |
| Pearl gray | `--color-dusty-blue` | `#AAA39A` | Active indicators and subtle highlights |
| Text | `--color-graphite` | `#33312F` | Primary body copy and borders |
| Warm taupe | `--color-mushroom` | `#948A7F` | Metadata labels, references, dividers |
| Pearl | `--color-cloud-white` | `#F5F3EE` | Product cards, forms, and tables |

Supporting derived tones:
- `--color-navy-hover`: `#292725` (hover and pressed ink surfaces)
- `--color-stone-light`: `#EEEAE2` (image frames, table headers, subtle info surfaces)
- `--color-border`: `rgba(51, 49, 47, 0.14)` (hairline structural borders)
- `--color-status-danger`: `#7A2E2E` (muted burgundy errors)
- `--color-status-success`: `#284239` (muted forest slate confirmations)
- `--color-status-warning`: `#5C4B2C` (muted amber pending order badge)

## Typography

Loaded via `next/font/google` in `src/app/layout.tsx`:
- **Headings**: `Space Grotesk` (`--font-space-grotesk`), tight `-0.02em` letter-spacing.
- **Body**: `Inter` (`--font-inter`), comfortable line height, `tabular-nums` for prices and inventory quantities.
- **Logo**: Supplied pearl interlocking monogram (`public/logo/soul-monogram.jpg`), displayed in the header, footer, and browser icon. Its black field is cropped and screen-blended against the dark brand surfaces.

## Photography & Media Assets

Local media mapping is centralized in `src/config/media.ts`. The homepage hero uses `public/images/hero-atmospheric.png`, an atmospheric monochrome artwork used only on the homepage. Product media continues to support backend `image_url` values and otherwise falls back to the clothing plates in `public/images/`.

> **Note:** During frontend creation, the automated image-generation service returned HTTP 500, so art-directed architectural SVG garment plates were created in `public/images/`. Replace these files with campaign/studio photographs and update `src/config/media.ts` (or wire backend image URLs) when assets are ready.

## Shape, Spacing, and Motion

- **Corners**: Sharp `0px` (`rounded-none`) on cards, panels, and media; `2px` (`rounded-xs`) on form inputs and buttons. No pill-card templates or drop-shadow bloat.
- **Container**: `.container-editorial` (`max-width: 1360px`, responsive horizontal padding `clamp(1rem, 3vw, 2.5rem)`).
- **Motion**: Minimal CSS transitions only (`160ms` UI, `360ms` image hover scale). All transitions honor `@media (prefers-reduced-motion: reduce)`.
- **Breakpoints**: Standard Tailwind mobile-first breakpoints (`sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`).

## How to Retheme the Site

1. Edit the monochrome and warm-neutral `:root` values in `src/app/globals.css`.
2. Swap font imports in `src/app/layout.tsx` if changing typography.
3. Replace `public/logo/soul-monogram.jpg` and update `logo.mark` in `src/config/site.ts` to change the brand mark throughout the site.
