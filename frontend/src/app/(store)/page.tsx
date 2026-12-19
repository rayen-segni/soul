import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { EDITORIAL_MEDIA } from "@/config/media";
import { fetchPublicProducts } from "@/lib/api/server-client";
import { ProductCard } from "@/components/products/ProductCard";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { formatApiErrorMessage } from "@/lib/api/errors";

export const metadata: Metadata = {
  title: "Soul — Urban Concrete Apparel",
  description:
    "Everyday contemporary clothing in neutral tones and structured cuts, offered via small-batch preorders.",
  alternates: { canonical: "/" },
};

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let featuredProducts = null;
  let loadError: string | null = null;

  try {
    const res = await fetchPublicProducts(
      { page: 1, page_size: 4, sort_by: "created_at", sort_order: "desc" },
      30,
    );
    featuredProducts = res.items;
  } catch (err) {
    loadError = formatApiErrorMessage(err, "Unable to connect to the product catalog right now.");
  }

  return (
    <div>
      {/* Editorial Asymmetric Hero */}
      <section className="border-b border-line bg-stone">
        <div className="container-editorial grid min-h-[calc(100vh-68px)] max-h-[860px] items-stretch gap-8 py-10 lg:grid-cols-12 lg:gap-12 lg:py-14">
          <div className="flex flex-col justify-between gap-10 lg:col-span-5 lg:py-6">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-mushroom">
                Urban Concrete / Preorder Release
              </p>
              <h1 className="mt-5 font-heading text-4xl font-medium leading-[1.06] tracking-[-0.03em] text-navy sm:text-5xl lg:text-[54px]">
                Built for daily wear in stone, navy, and denim.
              </h1>
              <p className="mt-6 max-w-md text-sm leading-relaxed text-graphite/85 sm:text-base">
                Structured everyday silhouettes without noise. Browse active garments, select
                your size and color, and place a preorder with or without an account.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2.5 border border-navy bg-navy px-7 py-3.5 text-xs font-medium uppercase tracking-[0.12em] text-cloud transition-colors hover:bg-navy-hover"
              >
                Explore collection
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/about"
                className="link-editorial text-xs font-medium uppercase tracking-[0.12em] text-graphite hover:text-navy"
              >
                About the brand
              </Link>
            </div>
          </div>

          <div className="relative min-h-[380px] overflow-hidden border border-line bg-stone-light sm:min-h-[480px] lg:col-span-7">
            <Image
              src={EDITORIAL_MEDIA.hero.src}
              alt={EDITORIAL_MEDIA.hero.alt}
              fill
              unoptimized
              priority
              sizes="(max-width: 1024px) 100vw, 58vw"
              className="object-cover"
            />
          </div>
        </div>
      </section>

      {/* Featured Products */}
      <section className="py-16 sm:py-20" aria-labelledby="featured-heading">
        <div className="container-editorial">
          <div className="flex flex-col items-start justify-between gap-4 border-b border-line pb-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-mushroom">
                Current Catalog
              </p>
              <h2
                id="featured-heading"
                className="mt-1 font-heading text-2xl font-medium text-navy sm:text-3xl"
              >
                Active pieces
              </h2>
            </div>

            <Link
              href="/shop"
              className="link-editorial text-xs font-medium uppercase tracking-[0.12em] text-navy"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8">
            {loadError ? (
              <ErrorState
                title="Catalog unavailable"
                description={loadError}
                action={
                  <Link
                    href="/shop"
                    className="text-xs font-medium uppercase tracking-[0.1em] text-navy underline underline-offset-4"
                  >
                    Open shop page
                  </Link>
                }
              />
            ) : !featuredProducts || featuredProducts.length === 0 ? (
              <EmptyState
                title="No active products published yet"
                description="Once products are added in the backend catalog, they will appear automatically on the storefront."
              />
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {featuredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Editorial Brand Statement */}
      <section className="border-t border-line bg-cloud py-16 sm:py-20">
        <div className="container-editorial grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="relative aspect-[10/7] overflow-hidden border border-line bg-stone-light lg:col-span-7">
            <Image
              src={EDITORIAL_MEDIA.brand.src}
              alt={EDITORIAL_MEDIA.brand.alt}
              fill
              unoptimized
              sizes="(max-width: 1024px) 100vw, 58vw"
              className="object-cover"
            />
          </div>

          <div className="flex flex-col gap-5 lg:col-span-5">
            <p className="text-[11px] uppercase tracking-[0.16em] text-mushroom">
              Approach
            </p>
            <h2 className="font-heading text-2xl font-medium leading-snug text-navy sm:text-3xl">
              Neutral surfaces. Practical shapes. Preorder quantities.
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              Each piece is offered directly against live available inventory. Select your
              preferred color and size, submit a preorder as a guest or signed-in member, and
              track your order status from your account when registered.
            </p>
            <div className="pt-2">
              <Link
                href="/feedback"
                className="link-editorial text-xs font-medium uppercase tracking-[0.12em] text-navy"
              >
                Read customer feedback
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
