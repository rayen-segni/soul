import type { Metadata } from "next";
import { ArrowUpRight, Instagram, MessageCircle } from "lucide-react";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact Soul on Instagram or WhatsApp about preorders, sizing, and the collection.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  const { instagram, whatsapp } = siteConfig.contact;
  const channels = [
    {
      ...instagram,
      name: "Instagram",
      detail: instagram.label,
      description: "Follow the collection and send us a message.",
      Icon: Instagram,
    },
    {
      ...whatsapp,
      name: "WhatsApp",
      detail: whatsapp.label,
      description: "Ask us directly about a preorder or product.",
      Icon: MessageCircle,
    },
  ];

  return (
    <div className="container-editorial py-10 sm:py-16">
      <section
        aria-labelledby="contact-heading"
        className="grid gap-5 lg:grid-cols-12 lg:gap-6"
      >
        <div className="flex flex-col justify-between rounded-md border border-line bg-cloud p-6 sm:p-9 lg:col-span-7">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
              Customer care <span className="mx-1.5 text-mushroom">/</span> Soul
            </p>
            <h1
              id="contact-heading"
              className="mt-5 max-w-xl font-heading text-4xl font-medium leading-[1.05] tracking-[-0.05em] text-graphite sm:text-5xl lg:text-6xl"
            >
              Let&apos;s talk
              <br />
              <span className="text-muted">about the details.</span>
            </h1>
            <p className="mt-5 max-w-lg text-sm leading-relaxed text-muted sm:text-base">
              Questions about an active preorder, sizing, or the collection? Reach out through
              whichever channel works best for you.
            </p>
          </div>

          <div className="mt-10 flex items-center gap-3 border-t border-line pt-5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-stone-light text-graphite">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
            </span>
            <p className="text-xs leading-relaxed text-muted">
              We&apos;re happy to help you find the right piece.
            </p>
          </div>
        </div>

        <div className="grid gap-4 lg:col-span-5">
          {channels.map(({ href, name, detail, description, Icon }) => (
            <a
              key={name}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex min-h-40 items-center justify-between gap-4 rounded-md border border-line bg-cloud p-5 transition-colors duration-200 hover:border-line-strong hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-graphite/30 sm:p-6"
            >
              <div className="flex min-w-0 items-start gap-4">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xs bg-stone-light text-graphite transition-colors group-hover:bg-black group-hover:text-cloud">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                    {name}
                  </p>
                  <p className="mt-1 break-all font-heading text-lg font-medium text-graphite">
                    {detail}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p>
                </div>
              </div>
              <ArrowUpRight
                className="h-4 w-4 shrink-0 text-muted transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-graphite"
                aria-hidden="true"
              />
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
