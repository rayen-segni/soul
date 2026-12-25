import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact channels and preorder inquiry information for Soul.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  const { instagram, whatsapp } = siteConfig.contact;
  const channels = [
    { channel: "Instagram", ...instagram },
    { channel: "WhatsApp", ...whatsapp },
  ];

  return (
    <div className="container-editorial py-12 sm:py-16">
      <div className="max-w-2xl">
        <p className="text-[11px] uppercase tracking-[0.16em] text-mushroom">Inquiries</p>
        <h1 className="mt-1.5 font-heading text-3xl font-medium text-navy sm:text-4xl">
          Contact
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          For questions about an active preorder, sizing, or catalog availability, reach out
          using the available channels below or leave a note through our public feedback page.
        </p>

        <div className="mt-10 border border-line bg-cloud p-6 sm:p-8">
          <dl className="flex flex-col divide-y divide-line">
            {channels.map(({ channel, href, label }) => (
              <div
                key={channel}
                className="flex flex-col gap-1 py-4 first:pt-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <dt className="text-xs uppercase tracking-[0.12em] text-muted">{channel}</dt>
                <dd className="text-sm font-medium text-graphite">
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 underline underline-offset-4 transition-colors hover:text-black"
                  >
                    {label}
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
