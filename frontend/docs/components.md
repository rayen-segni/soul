# Reusable Components Reference

## Layout & Navigation

- **`Header` (`src/components/layout/Header.tsx`)**: Sticky Deep Navy navigation bar with white S logo mark, primary links, conditional `Admin` link (`role === "ADMIN"`), auth actions, and accessible mobile menu drawer (Escape closes).
- **`Footer` (`src/components/layout/Footer.tsx`)**: Grounded Deep Navy footer with brand summary, links, preorder policy note, and env-configured contact channels.

## Product Components

- **`ProductCard` (`src/components/products/ProductCard.tsx`)**: Displays studio plate image, reference code, name, tabular price, color swatches (mapped via `getColorSwatchHex`), and unavailable indicator when `quantity <= 0`.
- **`ProductGallery` (`src/components/products/ProductGallery.tsx`)**: Primary 4:5 viewer with keyboard-accessible thumbnail strip.
- **`ProductCatalogClient` (`src/components/products/ProductCatalogClient.tsx`)**: Connects search, reference, color, size, min/max price, sorting, and pagination directly to `/api/proxy/products`.
- **`ProductDetailClient` (`src/components/products/ProductDetailClient.tsx`)**: Coordinates color/size radio selection, stock-capped quantity picker, `SizeRecommendationTool`, and navigation to `/preorder`.

## Size Recommendation Tool

- **UI Component**: `SizeRecommendationTool` (`src/components/products/SizeRecommendationTool.tsx`)
  - Compact collapsible panel toggled by **"Find my size"** below the size selector so it never competes with product photography or the preorder button.
  - Accepts Height (cm) and Weight (kg), invokes `recommendSize(...)`, displays `"Your suggested size: M"` with an explicit estimate disclaimer, provides a one-click **"Select {size}"** action, and lets users adjust measurements.
- **Engine**: `recommendSize` (`src/lib/utils/size-recommendation.ts`)
  - Pure, framework-independent TypeScript function covered by 9 Vitest unit tests (`src/lib/utils/size-recommendation.test.ts`).
- **Configuration**: `src/config/sizing.ts` (`SIZING_PROFILES`, `MEASUREMENT_BOUNDS`, `inferSizingProfile`).

## Orders & Feedback

- **`PreorderClient` (`src/components/orders/PreorderClient.tsx`)**: Dual-mode preorder form (authenticated vs. guest) with Zod validation, duplicate-submit guard, and confirmation receipt.
- **`FeedbackSection` (`src/components/feedback/FeedbackSection.tsx`)**: Reusable public feedback list + submission form (anonymous or authenticated) with owner/admin edit and delete actions.

## UI Primitives (`src/components/ui/`)

- `Button` (`primary`, `secondary`, `outline-light`, `ghost`, `danger`, loading spinner)
- `Input`, `Textarea`, `Select`, `FieldWrapper`
- `PriceDisplay` (currency-aware tabular formatting)
- `Pagination` (numbered accessible page controls)
- `LoadingState`, `EmptyState`, `ErrorState`, `InlineAlert`, `OrderStatusBadge`
