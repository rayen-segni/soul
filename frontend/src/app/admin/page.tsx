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
    <div className="container-editorial py-12 sm:py-16">
      <div className="mb-8 border-b border-line pb-6">
        <p className="text-[11px] uppercase tracking-[0.16em] text-muted">Management</p>
        <h1 className="mt-1.5 font-heading text-3xl font-medium text-graphite sm:text-4xl">
          Administration
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          Manage products, preorders, user accounts, and customer feedback.
        </p>
      </div>

      <AdminDashboard />
    </div>
  );
}
