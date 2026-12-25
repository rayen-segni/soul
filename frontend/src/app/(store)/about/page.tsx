import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EDITORIAL_MEDIA } from "@/config/media";
import { Reveal } from "@/components/ui/MotionPrimitives";

export const metadata: Metadata = {
  title: "About",
  description:
    "About Soul — a Tunisian fashion brand rooted in elegance, comfort, quality, identity, and timeless design.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <div className="container-editorial py-12 sm:py-16">
      <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
        <Reveal className="flex flex-col gap-6 lg:col-span-5">
          <p className="text-[11px] uppercase tracking-[0.16em] text-mushroom">The House</p>
          <h1 className="font-heading text-3xl font-medium leading-tight text-navy sm:text-4xl">
            Quiet elegance, designed with identity and restraint.
          </h1>
          <p className="text-sm leading-relaxed text-graphite/85">
            Soul is a Tunisian fashion brand dedicated to refined, timeless clothing shaped by
            elegance, comfort, and quality. Each piece is conceived to feel effortless today and
            enduring seasons ahead.
          </p>
          <p className="text-sm leading-relaxed text-muted">
            Pieces are managed through a preorder model directly tied to available inventory.
            Visitors can browse the full catalog and submit preorders without creating an
            account, or register to manage their profile and view past orders.
          </p>
          <div className="pt-2">
            <Link
              href="/shop"
              className="group link-editorial text-xs font-medium uppercase tracking-[0.12em] text-navy"
            >
              Browse collection
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-200 ease-out group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </div>
        </Reveal>

        <Reveal
          delay={0.1}
          className="relative aspect-[10/7] overflow-hidden border border-line bg-stone-light lg:col-span-7"
        >
          <Image
            src={EDITORIAL_MEDIA.brand.src}
            alt={EDITORIAL_MEDIA.brand.alt}
            fill
            unoptimized
            sizes="(max-width: 1024px) 100vw, 58vw"
            className="object-cover"
          />
        </Reveal>
      </div>

      <Reveal className="mt-16 grid gap-6 border-t border-line pt-12 md:grid-cols-3">
        <div className="border border-line bg-cloud p-6">
          <p className="text-[11px] uppercase tracking-[0.14em] text-mushroom">01 / Elegance</p>
          <h2 className="mt-2 font-heading text-lg font-medium text-navy">Timeless palette</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Deep navy, stone, dusty blue, graphite, and mushroom compose a serene wardrobe meant
            to endure beyond trends.
          </p>
        </div>

        <div className="border border-line bg-cloud p-6">
          <p className="text-[11px] uppercase tracking-[0.14em] text-mushroom">02 / Comfort</p>
          <h2 className="mt-2 font-heading text-lg font-medium text-navy">Deliberate preorders</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Preorders reserve available quantity immediately upon confirmation without online
            payment collection at submission.
          </p>
        </div>

        <div className="border border-line bg-cloud p-6">
          <p className="text-[11px] uppercase tracking-[0.14em] text-mushroom">03 / Fit</p>
          <h2 className="mt-2 font-heading text-lg font-medium text-navy">Guided sizing</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Each product page includes a height-and-weight size estimate constrained strictly
            to that item&apos;s available sizes.
          </p>
        </div>
      </Reveal>
    </div>
  );
}
