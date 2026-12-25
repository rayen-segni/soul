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
      <div className="mb-10 grid items-end gap-5 border-b border-navy/20 pb-7 md:grid-cols-12">
        <div className="md:col-span-8">
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-mushroom">Current collection</p>
          <h1 className="mt-2 font-heading text-[clamp(2.75rem,7vw,5.25rem)] font-medium leading-none tracking-[-0.055em] text-navy">
            The Collection
          </h1>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-muted md:col-span-4 md:pb-1">
          Active garments, clear specifications, and small-batch preorder quantities.
        </p>
      </div>

      <ProductCatalogClient initialData={initialData} initialError={initialError} />
    </div>
  );
}
