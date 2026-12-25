"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  Info,
  Mail,
  LogIn,
  LogOut,
  Menu,
  MessageSquareText,
  Shield,
  ShoppingBag,
  User,
  UserPlus,
  X,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { siteConfig } from "@/config/site";
import { useAuth } from "@/features/auth/AuthContext";
import { LUXURY_EASE } from "@/components/ui/MotionPrimitives";
import { cn } from "@/lib/utils/format";

const NAVIGATION_ICONS: Record<
  (typeof siteConfig.navigation)[number]["href"],
  LucideIcon
> = {
  "/": Home,
  "/shop": ShoppingBag,
  "/about": Info,
  "/feedback": MessageSquareText,
  "/contact": Mail,
};

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const updateScrollState = () => setScrolled(window.scrollY > 8);
    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    return () => window.removeEventListener("scroll", updateScrollState);
  }, []);

  useEffect(() => {
    if (pathname !== "/" || user?.role !== "ADMIN") return;

    const redirectKey = "soul-admin-initial-redirected";
    if (window.sessionStorage.getItem(redirectKey)) return;

    window.sessionStorage.setItem(redirectKey, "true");
    router.replace("/admin");
  }, [pathname, router, user?.role]);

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
    <header
      className={cn(
        "sticky top-0 z-40 border-b text-cloud transition-[background-color,border-color,backdrop-filter,box-shadow] duration-300",
        scrolled
          ? "border-cloud/20 bg-black/75 shadow-[0_8px_24px_rgba(0,0,0,0.18)] backdrop-blur-md"
          : "border-cloud/15 bg-black",
      )}
    >
      <div className="container-editorial flex h-[68px] items-center justify-between gap-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-cloud focus-visible:outline-cloud"
          aria-label="Soul home"
        >
          <span className="relative h-10 w-10 shrink-0 overflow-hidden" aria-hidden="true">
            <Image
              src={siteConfig.logo.mark}
              alt=""
              fill
              unoptimized
              priority
              sizes="40px"
              className="scale-[2.2] object-cover mix-blend-screen"
            />
          </span>
          <span className="font-serif text-sm font-medium uppercase tracking-[0.22em]">
            {siteConfig.name}
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-8 md:flex">
          {siteConfig.navigation.map((item) => {
            const active = isActive(item.href);
            const Icon = NAVIGATION_ICONS[item.href];
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "nav-link-underline inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.12em] transition-colors duration-200 focus-visible:outline-cloud",
                  active ? "text-cloud" : "text-cloud/75 hover:text-cloud",
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-5 md:flex">
          {user?.role === "ADMIN" && (
            <Link
              href="/admin"
              className={cn(
                "inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.12em] transition-colors focus-visible:outline-cloud",
                isActive("/admin") ? "text-cloud" : "text-cloud/75 hover:text-cloud",
              )}
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              Administration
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
                className="inline-flex items-center gap-1.5 rounded-sm px-2 py-1.5 text-xs uppercase tracking-[0.12em] text-cloud/65 transition-colors hover:bg-cloud/10 hover:text-cloud cursor-pointer focus-visible:outline-cloud"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign out
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-sm border border-cloud/35 px-4 py-1.5 text-xs uppercase tracking-[0.12em] transition-colors hover:border-cloud hover:bg-cloud/10 focus-visible:outline-cloud",
                isActive("/login") && "border-cloud bg-cloud/10",
              )}
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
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

      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            id="mobile-navigation"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: LUXURY_EASE }}
            className="overflow-hidden border-t border-cloud/15 bg-black md:hidden"
          >
            <div className="container-editorial flex flex-col divide-y divide-cloud/10 py-2">
              {siteConfig.navigation.map((item) => {
                const Icon = NAVIGATION_ICONS[item.href];
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 py-3.5 text-sm uppercase tracking-[0.12em] transition-colors",
                      isActive(item.href) ? "text-cloud font-medium" : "text-cloud/75",
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {item.label}
                  </Link>
                );
              })}

              {user?.role === "ADMIN" && (
                <Link
                  href="/admin"
                  className="flex items-center gap-2 py-3.5 text-sm uppercase tracking-[0.12em] text-cloud/75"
                >
                  <Shield className="h-4 w-4" aria-hidden="true" />
                  Administration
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
                    className="inline-flex items-center gap-2.5 rounded-sm px-2 py-3.5 text-left text-sm uppercase tracking-[0.12em] text-cloud/65 transition-colors hover:bg-cloud/10 hover:text-cloud cursor-pointer focus-visible:outline-cloud"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Sign out
                  </button>
                </>
              ) : (
                <div className="flex gap-3 py-4">
                  <Link
                    href="/login"
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-sm border border-cloud/40 py-2.5 text-xs uppercase tracking-[0.12em] text-cloud transition-colors hover:border-cloud hover:bg-cloud/10"
                  >
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-sm bg-cloud py-2.5 text-xs font-medium uppercase tracking-[0.12em] text-navy transition-opacity hover:opacity-90"
                  >
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    Register
                  </Link>
                </div>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
