import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { EDITORIAL_MEDIA } from "@/config/media";
import { fetchPublicProducts } from "@/lib/api/server-client";
import { ProductCard } from "@/components/products/ProductCard";
import {
  HeroReveal,
  Reveal,
  StaggerGroup,
  StaggerItem,
} from "@/components/ui/MotionPrimitives";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { formatApiErrorMessage } from "@/lib/api/errors";

export const metadata: Metadata = {
  title: "Soul — Tunisian Fashion House",
  description:
    "Quiet luxury from Tunisia. Timeless silhouettes rooted in elegance, comfort, quality, and identity, offered via small-batch preorders.",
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
      <section className="relative isolate min-h-[calc(100svh-68px)] overflow-hidden bg-navy text-cloud">
        <Image
          src={EDITORIAL_MEDIA.hero.src}
          alt={EDITORIAL_MEDIA.hero.alt}
          fill
          unoptimized
          priority
          sizes="100vw"
          className="object-cover object-[58%_50%] sm:object-center"
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(12,11,10,0.82)_0%,rgba(12,11,10,0.48)_48%,rgba(12,11,10,0.12)_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-navy/55 to-transparent" />

        <div className="container-editorial relative z-10 flex min-h-[calc(100svh-68px)] items-end pb-10 pt-28 sm:pb-14 lg:items-center lg:pb-10">
          <div className="max-w-[620px]">
            <HeroReveal delay={0.05} y={10}>
              <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-cloud/70 sm:text-[11px]">
                Tunisian clothing house / 2026
              </p>
            </HeroReveal>
            <HeroReveal delay={0.14} y={20}>
              <h1 className="mt-5 font-serif text-[clamp(4.25rem,11vw,9rem)] font-normal leading-[0.82] tracking-[-0.045em] text-cloud">
                SOUL
              </h1>
            </HeroReveal>
            <HeroReveal delay={0.24} y={14}>
              <p className="mt-7 max-w-md text-sm leading-relaxed text-cloud/85 sm:text-base">
                Denim, structure, and understated confidence. Small-batch pieces made for
                the city and shaped around real life.
              </p>
            </HeroReveal>
            <HeroReveal delay={0.34} y={12}>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/shop"
                  className="group inline-flex min-h-12 items-center gap-5 bg-cloud px-6 text-xs font-semibold uppercase tracking-[0.12em] text-navy transition-colors duration-200 hover:bg-stone active:scale-[0.985]"
                >
                  Explore the collection
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
                </Link>
                <Link
                  href="/about"
                  className="group inline-flex min-h-12 items-center gap-5 border border-cloud/45 px-6 text-xs font-semibold uppercase tracking-[0.12em] text-cloud transition-colors duration-200 hover:border-cloud hover:bg-cloud/10 active:scale-[0.985]"
                >
                  Discover the brand
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
                </Link>
              </div>
            </HeroReveal>
          </div>
        </div>
      </section>

      {/* Featured Products */}
      <section className="py-16 sm:py-20" aria-labelledby="featured-heading">
        <div className="container-editorial">
          <Reveal className="flex flex-col items-start justify-between gap-4 border-b border-line pb-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-mushroom">
                Current Collection
              </p>
              <h2
                id="featured-heading"
                className="mt-1 font-heading text-2xl font-medium text-navy sm:text-3xl"
              >
                Signature pieces
              </h2>
            </div>

            <Link
              href="/shop"
              className="group link-editorial text-xs font-medium uppercase tracking-[0.12em] text-navy"
            >
              View all
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-200 ease-out group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </Reveal>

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
              <StaggerGroup className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {featuredProducts.map((product) => (
                  <StaggerItem key={product.id}>
                    <ProductCard product={product} />
                  </StaggerItem>
                ))}
              </StaggerGroup>
            )}
          </div>
        </div>
      </section>

      {/* Editorial Brand Statement */}
      <section className="border-t border-line bg-cloud py-16 sm:py-20">
        <div className="container-editorial grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <Reveal className="relative aspect-[10/7] overflow-hidden border border-line bg-stone-light lg:col-span-7">
            <Image
              src={EDITORIAL_MEDIA.brand.src}
              alt={EDITORIAL_MEDIA.brand.alt}
              fill
              unoptimized
              sizes="(max-width: 1024px) 100vw, 58vw"
              className="object-cover"
            />
          </Reveal>

          <Reveal delay={0.1} className="flex flex-col gap-5 lg:col-span-5">
            <p className="text-[11px] uppercase tracking-[0.16em] text-mushroom">
              Philosophy
            </p>
            <h2 className="font-heading text-2xl font-medium leading-snug text-navy sm:text-3xl">
              Refined silhouettes. Quiet confidence. Thoughtful releases.
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              Every piece is created with attention to comfort, proportion, and enduring quality.
              Reserve available quantities directly through preorder, with or without an account,
              and follow your order status with ease.
            </p>
            <div className="pt-2">
              <Link
                href="/feedback"
                className="group link-editorial text-xs font-medium uppercase tracking-[0.12em] text-navy"
              >
                Read client impressions
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-200 ease-out group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
