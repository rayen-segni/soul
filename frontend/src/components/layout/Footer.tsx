import Link from "next/link";
import Image from "next/image";
import { siteConfig } from "@/config/site";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-cloud/15 bg-black text-cloud">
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
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-cloud/80">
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
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-cloud/80">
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
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-cloud/80">
              Preorders
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-cloud/70">
              Orders are submitted as preorders directly through the catalog. Payment is not
              collected online at submission.
            </p>
            <div className="mt-4 flex flex-col gap-2 text-sm text-cloud/80">
              <a
                href={siteConfig.contact.instagram.href}
                target="_blank"
                rel="noopener noreferrer"
                className="w-fit transition-colors hover:text-cloud"
              >
                Instagram
              </a>
              <a
                href={siteConfig.contact.whatsapp.href}
                target="_blank"
                rel="noopener noreferrer"
                className="w-fit transition-colors hover:text-cloud"
              >
                WhatsApp
              </a>
            </div>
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
