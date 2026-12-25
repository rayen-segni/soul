import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { EDITORIAL_MEDIA } from "@/config/media";
import { Reveal } from "@/components/ui/MotionPrimitives";

export const metadata: Metadata = {
  title: "About",
  description:
    "About Soul — a Tunisian fashion brand rooted in elegance, comfort, quality, identity, and timeless design.",
  alternates: { canonical: "/about" },
};

const principles = [
  {
    number: "01",
    title: "Quiet by design",
    description:
      "A restrained wardrobe in ink black, stone, graphite, and muted neutrals, made to feel considered beyond the season.",
  },
  {
    number: "02",
    title: "Preorder with clarity",
    description:
      "Each preorder is connected to live product availability. No online payment is collected when the request is submitted.",
  },
  {
    number: "03",
    title: "A more personal fit",
    description:
      "Product pages show available colors and sizes, with a height-and-weight estimate to help guide your choice.",
  },
];

export default function AboutPage() {
  return (
    <div className="container-editorial py-10 sm:py-16">
      <section
        aria-labelledby="about-heading"
        className="grid gap-5 lg:grid-cols-12 lg:gap-6"
      >
        <Reveal className="flex flex-col justify-between rounded-md bg-black p-6 text-cloud sm:p-9 lg:col-span-5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-cloud/60">
              The house <span className="mx-1.5 text-cloud/30">/</span> Tunisia
            </p>
            <h1
              id="about-heading"
              className="mt-7 font-heading text-4xl font-medium leading-[1.05] tracking-[-0.05em] sm:text-4xl"
            >
              Quiet elegance.
              <br />
              <span className="text-cloud/60">Made with intent.</span>
            </h1>
            <p className="mt-6 max-w-lg text-sm leading-relaxed text-cloud/75">
              A Tunisian fashion brand for refined, timeless clothing. Each piece balances
              comfort, quality, and quiet identity, designed to feel effortless today and endure
              beyond the season.
            </p>
          </div>

          <div className="mt-9 flex flex-wrap gap-3 border-t border-cloud/20 pt-5">
            <Link
              href="/shop"
              className="group inline-flex min-h-10 items-center gap-2 rounded-xs bg-cloud px-4 text-xs font-semibold uppercase tracking-[0.08em] text-black transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cloud/60"
            >
              Shop collection
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-10 items-center gap-2 rounded-xs border border-cloud/30 px-4 text-xs font-medium uppercase tracking-[0.08em] text-cloud transition-colors hover:bg-cloud/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cloud/60"
            >
              Contact
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </Reveal>

        <Reveal
          delay={0.1}
          className="relative min-h-[360px] overflow-hidden rounded-md border border-line bg-stone-light sm:aspect-[10/7] lg:col-span-7"
        >
          <Image
            src={EDITORIAL_MEDIA.brand.src}
            alt={EDITORIAL_MEDIA.brand.alt}
            fill
            unoptimized
            sizes="(max-width: 1024px) 100vw, 58vw"
            className="object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 bg-gradient-to-t from-black/70 via-black/20 to-transparent p-5 pt-20 text-cloud sm:p-7 sm:pt-24">
            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-cloud/70">
                Soul / 01
              </p>
              <p className="mt-1 font-heading text-lg font-medium">Form, fabric, feeling.</p>
            </div>
            <span className="hidden border-l border-cloud/40 pl-3 text-[10px] uppercase tracking-[0.12em] text-cloud/70 sm:block">
              Tunisian fashion
            </span>
          </div>
        </Reveal>
      </section>

      <section aria-label="Our principles" className="mt-16 sm:mt-20">
        <Reveal className="mb-6 flex flex-col gap-2 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
              What guides us
            </p>
            <h2 className="mt-1 font-heading text-2xl font-medium tracking-[-0.03em] text-graphite sm:text-3xl">
              The Soul approach
            </h2>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-muted">
            Thoughtful pieces, clear choices, and a straightforward preorder experience.
          </p>
        </Reveal>

        <div className="grid gap-4 md:grid-cols-3">
          {principles.map((principle, index) => (
            <Reveal key={principle.number} delay={index * 0.06}>
              <article className="h-full rounded-md border border-line bg-cloud p-5 transition-colors duration-200 hover:border-line-strong sm:p-6">
                <p className="font-mono text-xs text-muted">{principle.number}</p>
                <h3 className="mt-8 font-heading text-lg font-medium text-graphite">
                  {principle.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {principle.description}
                </p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>
    </div>
  );
}
