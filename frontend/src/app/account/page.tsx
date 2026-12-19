import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerCurrentUser } from "@/lib/auth/session";
import { AccountDashboard } from "@/features/users/AccountDashboard";

export const metadata: Metadata = {
  title: "Account",
  description: "Manage your profile, preorder history, and feedback.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await getServerCurrentUser();
  if (!user) {
    redirect("/login?next=/account");
  }

  return (
    <div className="container-editorial py-12 sm:py-16">
      <div className="mb-8 border-b border-line pb-6">
        <p className="text-[11px] uppercase tracking-[0.16em] text-mushroom">Account</p>
        <h1 className="mt-1.5 font-heading text-3xl font-medium text-navy sm:text-4xl">
          {user.first_name} {user.last_name}
        </h1>
        <p className="mt-1.5 text-sm text-muted">{user.phone}</p>
      </div>

      <AccountDashboard initialUser={user} />
    </div>
  );
}
