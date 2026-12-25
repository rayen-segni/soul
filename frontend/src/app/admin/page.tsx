import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerCurrentUser } from "@/lib/auth/session";
import { AdminDashboard } from "@/features/admin/AdminDashboard";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Admin",
  description: "Administrative management for products, preorders, users, and feedback.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getServerCurrentUser();

  if (!user) {
    redirect("/login?next=/admin");
  }

  if (user.role !== "ADMIN") {
    return (
      <div className="container-editorial py-16">
        <div className="max-w-lg border border-danger/30 bg-cloud p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-danger">
            403 Forbidden
          </p>
          <h1 className="mt-2 font-heading text-2xl font-medium text-graphite">
            Administrator access required
          </h1>
          <p className="mt-2 text-sm text-muted">
            Your account does not have permission to manage catalog products, orders, or users.
          </p>
          <div className="mt-6">
            <Link href="/">
              <Button size="sm" variant="secondary">
                Return to storefront
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-editorial py-10 sm:py-14">
      <div className="mb-8 flex flex-col gap-4 border-b border-line pb-7 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-navy" aria-hidden="true" />
            Management
          </p>
          <h1 className="mt-2 font-heading text-4xl font-medium tracking-[-0.04em] text-graphite sm:text-5xl">
            Administration
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
            Manage products, preorders, user accounts, and customer feedback.
          </p>
        </div>
        <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
          SOUL · Administration
        </span>
      </div>

      <AdminDashboard />
    </div>
  );
}
