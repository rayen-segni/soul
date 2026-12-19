"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Menu, Shield, User, X } from "lucide-react";
import { siteConfig } from "@/config/site";
import { useAuth } from "@/features/auth/AuthContext";
import { cn } from "@/lib/utils/format";

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    router.push("/");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-cloud/15 bg-navy text-cloud">
      <div className="container-editorial flex h-[68px] items-center justify-between gap-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-cloud focus-visible:outline-cloud"
          aria-label="Soul home"
        >
          <Image
            src={siteConfig.logo.white}
            alt={siteConfig.logo.alt}
            width={26}
            height={26}
            unoptimized
            priority
            className="h-6 w-6 shrink-0"
          />
          <span className="font-heading text-sm font-semibold uppercase tracking-[0.22em]">
            {siteConfig.name}
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-8 md:flex">
          {siteConfig.navigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "text-xs uppercase tracking-[0.12em] transition-colors focus-visible:outline-cloud",
                isActive(item.href)
                  ? "text-cloud underline underline-offset-8 decoration-dusty-blue"
                  : "text-cloud/75 hover:text-cloud",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-5 md:flex">
          {user?.role === "ADMIN" && (
            <Link
              href="/admin"
              className={cn(
                "inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.12em] transition-colors focus-visible:outline-cloud",
                isActive("/admin") ? "text-cloud" : "text-dusty-blue hover:text-cloud",
              )}
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              Admin
            </Link>
          )}

          {user ? (
            <div className="flex items-center gap-4">
              <Link
                href="/account"
                className={cn(
                  "inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.12em] transition-colors focus-visible:outline-cloud",
                  isActive("/account") ? "text-cloud" : "text-cloud/80 hover:text-cloud",
                )}
              >
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                {user.first_name}
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="text-xs uppercase tracking-[0.12em] text-cloud/65 transition-colors hover:text-cloud cursor-pointer focus-visible:outline-cloud"
              >
                Sign out
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className={cn(
                "inline-flex items-center gap-1.5 border border-cloud/35 px-4 py-1.5 text-xs uppercase tracking-[0.12em] transition-colors hover:border-cloud hover:bg-cloud/10 focus-visible:outline-cloud",
                isActive("/login") && "border-cloud bg-cloud/10",
              )}
            >
              Sign in
            </Link>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-navigation"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          className="inline-flex h-10 w-10 items-center justify-center text-cloud md:hidden cursor-pointer focus-visible:outline-cloud"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileOpen && (
        <nav
          id="mobile-navigation"
          aria-label="Mobile navigation"
          className="border-t border-cloud/15 bg-navy md:hidden"
        >
          <div className="container-editorial flex flex-col divide-y divide-cloud/10 py-2">
            {siteConfig.navigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "py-3.5 text-sm uppercase tracking-[0.12em] transition-colors",
                  isActive(item.href) ? "text-cloud font-medium" : "text-cloud/75",
                )}
              >
                {item.label}
              </Link>
            ))}

            {user?.role === "ADMIN" && (
              <Link
                href="/admin"
                className="flex items-center gap-2 py-3.5 text-sm uppercase tracking-[0.12em] text-dusty-blue"
              >
                <Shield className="h-4 w-4" aria-hidden="true" />
                Admin
              </Link>
            )}

            {user ? (
              <>
                <Link
                  href="/account"
                  className="flex items-center gap-2 py-3.5 text-sm uppercase tracking-[0.12em] text-cloud/90"
                >
                  <User className="h-4 w-4" aria-hidden="true" />
                  Account ({user.first_name})
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="py-3.5 text-left text-sm uppercase tracking-[0.12em] text-cloud/65 cursor-pointer"
                >
                  Sign out
                </button>
              </>
            ) : (
              <div className="flex gap-3 py-4">
                <Link
                  href="/login"
                  className="flex-1 border border-cloud/40 py-2.5 text-center text-xs uppercase tracking-[0.12em] text-cloud"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="flex-1 bg-cloud py-2.5 text-center text-xs font-medium uppercase tracking-[0.12em] text-navy"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
