# Reusable Components Reference

## Layout & Navigation

- **`Header` (`src/components/layout/Header.tsx`)**: Sticky, solid ink-black navigation bar with the supplied pearl Soul monogram, primary links, conditional administration link (`role === "ADMIN"`), auth actions, and an accessible mobile menu.
- **`Footer` (`src/components/layout/Footer.tsx`)**: Grounded ink-black footer with the Soul monogram, brand summary, links, preorder policy note, and Instagram/WhatsApp contact links.

## Product Components

- **`ProductCard` (`src/components/products/ProductCard.tsx`)**: Reusable white fashion card with 4:5 imagery, product-mode-aware pricing and actions, a visit-only favorite toggle, waitlist signup, and a scheduled opening label for hidden waitlist products.
- **`ProductGallery` (`src/components/products/ProductGallery.tsx`)**: Primary 4:5 product image viewer; shows a keyboard-accessible thumbnail strip when multiple product images are provided.
- **`ProductCatalogClient` (`src/components/products/ProductCatalogClient.tsx`)**: Connects staged search, reference, color, size, min/max price, sorting, and pagination directly to `/api/proxy/products`. Active filters appear as individually removable chips.
- **`ProductFilterDialog` (`src/components/products/ProductFilterDialog.tsx`)**: Responsive, keyboard-accessible filter sheet with staged price, color, size, and reference controls; Escape and backdrop close it, and Apply sends the selected filters together.
- **`ProductDetailClient` (`src/components/products/ProductDetailClient.tsx`)**: Presents the product gallery beside a refined product panel, coordinating color/size selection, stock-capped ordering for Pre-Order/Order products, waitlist signup, and `SizeRecommendationTool`. Hidden waitlist products are blocked from detail routes.

## Size Recommendation Tool

- **UI Component**: `SizeRecommendationTool` (`src/components/products/SizeRecommendationTool.tsx`)
  - Compact collapsible panel toggled by **"Find my size"** below the size selector so it never competes with product photography or the preorder button.
  - Uses accessible height and weight sliders with plus/minus step controls, invokes `recommendSize(...)`, displays the estimate with a fit disclaimer, and provides a one-click **"Select {size}"** action.
- **Engine**: `recommendSize` (`src/lib/utils/size-recommendation.ts`)
  - Pure, framework-independent TypeScript function covered by 9 Vitest unit tests (`src/lib/utils/size-recommendation.test.ts`).
- **Configuration**: `src/config/sizing.ts` (`SIZING_PROFILES`, `MEASUREMENT_BOUNDS`, `inferSizingProfile`).

## Orders & Feedback

- **`PreorderClient` (`src/components/orders/PreorderClient.tsx`)**: Dual-mode order form (authenticated vs. guest) with Zod validation, a prefilled editable delivery number, duplicate-submit guard, and confirmation receipt.
- **`WaitlistSignupModal` (`src/components/orders/WaitlistSignupModal.tsx`)**: Accessible delivery-number and variant signup for waitlist products; records interest without pricing, delivery address, or inventory reservation.
- **`FeedbackSection` (`src/components/feedback/FeedbackSection.tsx`)**: Reusable responsive feedback form and individual entry cards, rating filter, and accessible custom rating controls; supports anonymous/authenticated submissions and owner/admin edit and delete actions.

## Administration

- **`AdminModal` (`src/features/admin/AdminModal.tsx`)**: Shared responsive dialog with Escape/backdrop handling, focus trapping and restoration, scroll locking, reduced-motion transitions, and submit-time close protection.
- **`DeleteConfirmationModal` (`src/features/admin/DeleteConfirmationModal.tsx`)**: Reusable destructive-action confirmation dialog used before admin deletes.
- **`ProductFormModal` (`src/features/admin/ProductFormModal.tsx`)** and **`UserFormModal` (`src/features/admin/UserFormModal.tsx`)**: Shared create/edit forms with schema-backed validation in `AdminDashboard`; user editing leaves the existing password undisclosed and only permits role changes for administrators.
- **`ProductOrderTypeSelect` (`src/features/admin/ProductOrderTypeSelect.tsx`)**: Reusable, typed product-mode selector styled with the shared accessible `CustomSelect`.
- **`OrderPrintPreview` (`src/features/admin/OrderPrintPreview.tsx`)** and **`OrderPrintTemplate` (`src/features/admin/OrderPrintTemplate.tsx`)**: Preview order packing sheets on-screen and print/export genuine A5 portrait PDFs through the browser print dialog. PDF filename is seeded from the order ID; select “Save as PDF” in the dialog to download.
- **`AdminDashboard` (`src/features/admin/AdminDashboard.tsx`)**: Uses responsive management cards, filters orders and waitlist signups by product, and provides server-backed product order mode and customization-opening controls.
- **`ToastNotification` (`src/components/ui/ToastNotification.tsx`)**: Accessible, responsive success/error toast with a dismiss control, longer error timeout, hover/focus pause, and reduced-motion support.

## UI Primitives (`src/components/ui/`)

- `Button` (`primary`, `secondary`, `outline-light`, `ghost`, `danger`, loading spinner)
- `Input`, `Textarea`, native `Select`, accessible `CustomSelect` (`brand` and neutral tones), `FieldWrapper`, `ProductFilterDialog`
- `PriceDisplay` (currency-aware tabular formatting)
- `Pagination` (numbered accessible page controls)
- `LoadingState`, `EmptyState`, `ErrorState`, `InlineAlert`, `OrderStatusBadge`
