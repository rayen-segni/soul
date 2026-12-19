import type { Metadata } from "next";
import { fetchPublicProducts } from "@/lib/api/server-client";
import { formatApiErrorMessage } from "@/lib/api/errors";
import { ProductCatalogClient } from "@/components/products/ProductCatalogClient";

export const metadata: Metadata = {
  title: "Shop Collection",
  description:
    "Browse, search, and filter active clothing preorders by color, size, reference, and price.",
  alternates: { canonical: "/shop" },
};

export const dynamic = "force-dynamic";

export default async function ShopPage() {
  let initialData = null;
  let initialError: string | null = null;

  try {
    initialData = await fetchPublicProducts(
      { page: 1, page_size: 12, sort_by: "created_at", sort_order: "desc" },
      30,
    );
  } catch (err) {
    initialError = formatApiErrorMessage(err, "Unable to reach the catalog API.");
  }

  return (
    <div className="container-editorial py-12 sm:py-16">
      <div className="mb-8 border-b border-line pb-6">
        <p className="text-[11px] uppercase tracking-[0.16em] text-mushroom">Catalog</p>
        <h1 className="mt-1.5 font-heading text-3xl font-medium text-navy sm:text-4xl">
          Collection
        </h1>
        <p className="mt-2 max-w-xl text-sm text-muted">
          Showing active pieces currently available in the store catalog. Quantities update
          live on preorder submission.
        </p>
      </div>

      <ProductCatalogClient initialData={initialData} initialError={initialError} />
    </div>
  );
}
