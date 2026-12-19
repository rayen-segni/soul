import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact channels and preorder inquiry information for Soul.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  const { email, phone, instagram } = siteConfig.contact;
  const hasAnyChannel = Boolean(email || phone || instagram);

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
          {hasAnyChannel ? (
            <dl className="flex flex-col divide-y divide-line">
              {email && (
                <div className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0 sm:flex-row sm:justify-between">
                  <dt className="text-xs uppercase tracking-[0.12em] text-mushroom">Email</dt>
                  <dd className="text-sm font-medium text-navy">
                    <a href={`mailto:${email}`} className="underline underline-offset-4">
                      {email}
                    </a>
                  </dd>
                </div>
              )}
              {phone && (
                <div className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0 sm:flex-row sm:justify-between">
                  <dt className="text-xs uppercase tracking-[0.12em] text-mushroom">Phone</dt>
                  <dd className="text-sm font-medium text-navy">{phone}</dd>
                </div>
              )}
              {instagram && (
                <div className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0 sm:flex-row sm:justify-between">
                  <dt className="text-xs uppercase tracking-[0.12em] text-mushroom">Instagram</dt>
                  <dd className="text-sm font-medium text-navy">{instagram}</dd>
                </div>
              )}
            </dl>
          ) : (
            <div className="flex flex-col gap-4">
              <p className="text-sm leading-relaxed text-graphite">
                Direct contact channels have not yet been configured in this environment. Set{" "}
                <code className="bg-stone-light px-1.5 py-0.5 text-xs">
                  NEXT_PUBLIC_CONTACT_EMAIL
                </code>
                ,{" "}
                <code className="bg-stone-light px-1.5 py-0.5 text-xs">
                  NEXT_PUBLIC_CONTACT_PHONE
                </code>
                , or{" "}
                <code className="bg-stone-light px-1.5 py-0.5 text-xs">
                  NEXT_PUBLIC_CONTACT_INSTAGRAM
                </code>{" "}
                to publish them here.
              </p>
              <div>
                <Link
                  href="/feedback"
                  className="link-editorial text-xs font-medium uppercase tracking-[0.12em] text-navy"
                >
                  Leave feedback instead
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
