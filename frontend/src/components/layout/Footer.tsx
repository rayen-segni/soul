import Link from "next/link";
import Image from "next/image";
import { siteConfig } from "@/config/site";

export function Footer() {
  const hasContactChannels = Boolean(
    siteConfig.contact.email || siteConfig.contact.phone || siteConfig.contact.instagram,
  );

  return (
    <footer className="mt-auto border-t border-cloud/15 bg-navy text-cloud">
      <div className="container-editorial py-14">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="relative h-10 w-10 shrink-0 overflow-hidden" aria-hidden="true">
                <Image
                  src={siteConfig.logo.mark}
                  alt=""
                  fill
                  unoptimized
                  sizes="40px"
                  className="scale-[2.2] object-cover mix-blend-screen"
                />
              </span>
              <span className="font-serif text-sm font-medium uppercase tracking-[0.22em]">
                {siteConfig.name}
              </span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-cloud/70">
              A Tunisian fashion house guided by quiet elegance, comfort, quality, and
              distinctive, timeless design. Offered through small-batch preorders.
            </p>
          </div>

          <div className="md:col-span-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dusty-blue">
              Explore
            </h2>
            <ul className="mt-4 flex flex-col gap-2.5 text-sm text-cloud/75">
              {siteConfig.navigation.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="transition-colors hover:text-cloud">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dusty-blue">
              Account
            </h2>
            <ul className="mt-4 flex flex-col gap-2.5 text-sm text-cloud/75">
              <li>
                <Link href="/login" className="transition-colors hover:text-cloud">
                  Sign in
                </Link>
              </li>
              <li>
                <Link href="/register" className="transition-colors hover:text-cloud">
                  Create account
                </Link>
              </li>
              <li>
                <Link href="/account" className="transition-colors hover:text-cloud">
                  Order history
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dusty-blue">
              Preorders
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-cloud/70">
              Orders are submitted as preorders directly through the catalog. Payment is not
              collected online at submission.
            </p>
            {hasContactChannels && (
              <div className="mt-4 flex flex-col gap-1 text-sm text-cloud/80">
                {siteConfig.contact.email && <span>{siteConfig.contact.email}</span>}
                {siteConfig.contact.phone && <span>{siteConfig.contact.phone}</span>}
                {siteConfig.contact.instagram && <span>{siteConfig.contact.instagram}</span>}
              </div>
            )}
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-cloud/15 pt-6 text-xs text-cloud/55 sm:flex-row sm:items-center sm:justify-between">
          <span>&copy; {new Date().getFullYear()} {siteConfig.name}. All rights reserved.</span>
          <span>Tunisian Quiet Luxury</span>
        </div>
      </div>
    </footer>
  );
}
