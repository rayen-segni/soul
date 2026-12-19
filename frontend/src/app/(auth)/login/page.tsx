import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/features/auth/AuthForms";
import { LoadingState } from "@/components/ui/States";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your Soul account to place preorders and manage order history.",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <div className="container-editorial flex justify-center py-14 sm:py-20">
      <div className="w-full max-w-md border border-line bg-cloud p-6 sm:p-8">
        <p className="text-[11px] uppercase tracking-[0.16em] text-mushroom">Account</p>
        <h1 className="mt-1.5 font-heading text-2xl font-medium text-navy">Sign in</h1>
        <p className="mt-2 text-sm text-muted">
          Use your registered phone number and password to access your account.
        </p>

        <div className="mt-7">
          <Suspense fallback={<LoadingState label="Loading form..." />}>
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
