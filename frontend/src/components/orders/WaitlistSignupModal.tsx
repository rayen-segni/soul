"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
import { InlineAlert } from "@/components/ui/States";
import { AdminModal } from "@/features/admin/AdminModal";
import { useAuth } from "@/features/auth/AuthContext";
import { formatApiErrorMessage } from "@/lib/api/errors";
import { waitlistApi } from "@/lib/api/client";
import { waitlistSignupSchema } from "@/lib/validation/schemas";
import type { ProductResponse } from "@/types/api";

interface WaitlistSignupModalProps {
  product: ProductResponse;
  open: boolean;
  initialColor?: string;
  initialSize?: string;
  onClose: () => void;
}

export function WaitlistSignupModal({
  product,
  open,
  initialColor,
  initialSize,
  onClose,
}: WaitlistSignupModalProps) {
  const { user } = useAuth();
  const [firstName, setFirstName] = useState(user?.first_name ?? "");
  const [lastName, setLastName] = useState(user?.last_name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [color, setColor] = useState(initialColor ?? product.available_colors[0] ?? "");
  const [size, setSize] = useState(initialSize ?? product.available_sizes[0] ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const formId = `waitlist-signup-form-${product.id}`;
  const titleId = `waitlist-signup-title-${product.id}`;

  useEffect(() => {
    if (!open) return;
    setFirstName(user?.first_name ?? "");
    setLastName(user?.last_name ?? "");
    setPhone(user?.phone ?? "");
    setColor(initialColor ?? product.available_colors[0] ?? "");
    setSize(initialSize ?? product.available_sizes[0] ?? "");
    setError(null);
    setSubmitted(false);
  }, [open, user, initialColor, initialSize, product]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const parsed = waitlistSignupSchema.safeParse({
      first_name: firstName,
      last_name: lastName,
      phone,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your contact details.");
      return;
    }

    setSubmitting(true);
    try {
      await waitlistApi.create({
        product_id: product.id,
        ...parsed.data,
        selected_color: color || null,
        selected_size: size || null,
      });
      setSubmitted(true);
    } catch (err) {
      setError(formatApiErrorMessage(err, "Unable to join the waitlist."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminModal
      open={open}
      title={submitted ? "You're on the list" : `Join the waitlist`}
      titleId={titleId}
      description={product.name}
      isSubmitting={submitting}
      onClose={onClose}
      footer={
        submitted ? (
          <Button type="button" onClick={onClose}>
            Done
          </Button>
        ) : (
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button type="submit" form={formId} loading={submitting}>
              Join waitlist
            </Button>
          </>
        )
      }
    >
      {submitted ? (
        <InlineAlert tone="success">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            Your interest in {product.name} has been recorded. We’ll use {phone} to contact
            you. No inventory was reserved.
          </span>
        </InlineAlert>
      ) : (
        <form id={formId} onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <p className="text-sm leading-relaxed text-muted">
            Leave your contact details and we’ll keep your interest on file. Joining the
            waitlist does not place an order or reserve stock.
          </p>
          {error && <InlineAlert tone="error">{error}</InlineAlert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="First name"
              name="first_name"
              autoComplete="given-name"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              required
            />
            <Input
              label="Last name"
              name="last_name"
              autoComplete="family-name"
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              required
            />
          </div>
          <Input
            label="Delivery phone number"
            name="phone"
            type="tel"
            autoComplete="tel"
            hint="Your saved phone is prefilled. Enter another number if we should call a different one."
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            required
          />
          {product.available_colors.length > 0 && (
            <Select
              label="Color"
              name="waitlist_color"
              value={color}
              onChange={(event) => setColor(event.target.value)}
              options={[
                { value: "", label: "Any color" },
                ...product.available_colors.map((option) => ({
                  value: option,
                  label: option,
                })),
              ]}
            />
          )}
          {product.available_sizes.length > 0 && (
            <Select
              label="Size"
              name="waitlist_size"
              value={size}
              onChange={(event) => setSize(event.target.value)}
              options={[
                { value: "", label: "Any size" },
                ...product.available_sizes.map((option) => ({
                  value: option,
                  label: option,
                })),
              ]}
            />
          )}
        </form>
      )}
    </AdminModal>
  );
}
