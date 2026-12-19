"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/features/auth/AuthContext";
import { formatApiErrorMessage } from "@/lib/api/errors";
import { loginSchema, registerSchema } from "@/lib/validation/schemas";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { InlineAlert } from "@/components/ui/States";

function safeNextPath(nextParam: string | null): string {
  if (!nextParam || !nextParam.startsWith("/") || nextParam.startsWith("//")) {
    return "/account";
  }
  return nextParam;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = loginSchema.safeParse({ phone, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your login details.");
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(parsed.data);
      const next = searchParams.get("next");
      const destination = next
        ? safeNextPath(next)
        : user.role === "ADMIN"
          ? "/admin"
          : "/account";
      router.push(destination);
      router.refresh();
    } catch (err) {
      setError(formatApiErrorMessage(err, "Invalid phone number or password."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
      <Input
        label="Phone number"
        name="phone"
        type="tel"
        autoComplete="tel"
        placeholder="+21620123456"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        required
      />

      <Input
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />

      {error && <InlineAlert tone="error">{error}</InlineAlert>}

      <Button type="submit" size="lg" fullWidth loading={submitting}>
        Sign in
      </Button>

      <p className="text-center text-sm text-muted">
        New here?{" "}
        <Link href="/register" className="font-medium text-navy underline underline-offset-4">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const { register } = useAuth();

  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    age: "",
    phone: "",
    home_address: "",
    password: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const updateField = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const parsed = registerSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check your registration details.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await register(parsed.data);
      if (result.authenticated) {
        router.push("/account");
        router.refresh();
      } else {
        setNotice("Account created. Sign in with your phone number and password.");
      }
    } catch (err) {
      setError(formatApiErrorMessage(err, "Unable to create account."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="First name"
          name="first_name"
          autoComplete="given-name"
          value={form.first_name}
          onChange={(e) => updateField("first_name", e.target.value)}
          required
        />
        <Input
          label="Last name"
          name="last_name"
          autoComplete="family-name"
          value={form.last_name}
          onChange={(e) => updateField("last_name", e.target.value)}
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Age"
          name="age"
          type="number"
          min={13}
          max={120}
          value={form.age}
          onChange={(e) => updateField("age", e.target.value)}
          required
        />
        <Input
          label="Phone number"
          name="phone"
          type="tel"
          autoComplete="tel"
          placeholder="+21620123456"
          value={form.phone}
          onChange={(e) => updateField("phone", e.target.value)}
          required
        />
      </div>

      <Input
        label="Home address"
        name="home_address"
        autoComplete="street-address"
        value={form.home_address}
        onChange={(e) => updateField("home_address", e.target.value)}
        required
      />

      <Input
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="Minimum 8 characters."
        value={form.password}
        onChange={(e) => updateField("password", e.target.value)}
        required
      />

      {error && <InlineAlert tone="error">{error}</InlineAlert>}
      {notice && <InlineAlert tone="success">{notice}</InlineAlert>}

      <Button type="submit" size="lg" fullWidth loading={submitting}>
        Create account
      </Button>

      <p className="text-center text-sm text-muted">
        Already registered?{" "}
        <Link href="/login" className="font-medium text-navy underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </form>
  );
}
