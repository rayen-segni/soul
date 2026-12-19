import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EDITORIAL_MEDIA } from "@/config/media";

export const metadata: Metadata = {
  title: "About",
  description:
    "About Soul — understated everyday clothing focused on clean proportions and preorder releases.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <div className="container-editorial py-12 sm:py-16">
      <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
        <div className="flex flex-col gap-6 lg:col-span-5">
          <p className="text-[11px] uppercase tracking-[0.16em] text-mushroom">Brand</p>
          <h1 className="font-heading text-3xl font-medium leading-tight text-navy sm:text-4xl">
            Understated garments, released deliberately.
          </h1>
          <p className="text-sm leading-relaxed text-graphite/85">
            Soul is built around practical everyday clothing—denim, casual jackets, and neutral
            wardrobe staples shaped with clean geometry and muted architectural tones.
          </p>
          <p className="text-sm leading-relaxed text-muted">
            Pieces are managed through a preorder model directly tied to available inventory.
            Visitors can browse the full catalog and submit preorders without creating an
            account, or register to manage their profile and view past orders.
          </p>
          <div className="pt-2">
            <Link
              href="/shop"
              className="link-editorial text-xs font-medium uppercase tracking-[0.12em] text-navy"
            >
              Browse collection
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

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
      </div>

      <div className="mt-16 grid gap-6 border-t border-line pt-12 md:grid-cols-3">
        <div className="border border-line bg-cloud p-6">
          <p className="text-[11px] uppercase tracking-[0.14em] text-mushroom">01 / Palette</p>
          <h2 className="mt-2 font-heading text-lg font-medium text-navy">Neutral ground</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Deep navy, stone, dusty blue, graphite, and mushroom keep every piece easy to pair
            across seasons.
          </p>
        </div>

        <div className="border border-line bg-cloud p-6">
          <p className="text-[11px] uppercase tracking-[0.14em] text-mushroom">02 / Ordering</p>
          <h2 className="mt-2 font-heading text-lg font-medium text-navy">Direct preorders</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Preorders reserve available quantity immediately upon confirmation without online
            payment collection at submission.
          </p>
        </div>

        <div className="border border-line bg-cloud p-6">
          <p className="text-[11px] uppercase tracking-[0.14em] text-mushroom">03 / Sizing</p>
          <h2 className="mt-2 font-heading text-lg font-medium text-navy">Guided fit tool</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Each product page includes a height-and-weight size estimate constrained strictly
            to that item&apos;s available sizes.
          </p>
        </div>
      </div>
    </div>
  );
}
