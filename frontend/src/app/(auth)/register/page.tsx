import type { Metadata } from "next";
import { RegisterForm } from "@/features/auth/AuthForms";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create a customer account to track preorders and manage feedback.",
  robots: { index: false, follow: false },
};

export default function RegisterPage() {
  return (
    <div className="container-editorial flex justify-center py-14 sm:py-20">
      <div className="w-full max-w-lg border border-line bg-cloud p-6 sm:p-8">
        <p className="text-[11px] uppercase tracking-[0.16em] text-mushroom">Account</p>
        <h1 className="mt-1.5 font-heading text-2xl font-medium text-navy">Create account</h1>
        <p className="mt-2 text-sm text-muted">
          Register to reuse your contact profile on preorders and view your order history.
          Public registration always creates a standard customer account.
        </p>

        <div className="mt-7">
          <RegisterForm />
        </div>
      </div>
    </div>
  );
}
