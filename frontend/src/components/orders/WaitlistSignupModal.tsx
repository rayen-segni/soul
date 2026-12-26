"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
import { InlineAlert } from "@/components/ui/States";
import { AdminModal } from "@/features/admin/AdminModal";
import { useAuth } from "@/features/auth/AuthContext";
import { formatApiErrorMessage } from "@/lib/api/errors";
import { notificationsApi, waitlistApi } from "@/lib/api/client";
import {
  createBrowserPushSubscription,
  requestBrowserPushPermission,
  supportsBrowserPush,
} from "@/lib/notifications/browser-push";
import { waitlistSignupSchema } from "@/lib/validation/schemas";
import type { BrowserPushSubscription, ProductResponse, WaitlistEntryCreateRequest } from "@/types/api";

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
  const [pushChoiceRequired, setPushChoiceRequired] = useState(false);
  const [pushSetupIssue, setPushSetupIssue] = useState<string | null>(null);
  const [offerSignIn, setOfferSignIn] = useState(false);
  const [pendingSignup, setPendingSignup] = useState<WaitlistEntryCreateRequest | null>(null);
  const [pushPublicKey, setPushPublicKey] = useState<string | null>(null);
  const [pushConfigStatus, setPushConfigStatus] = useState<
    "checking" | "ready" | "unavailable" | "unsupported"
  >("checking");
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
    setPushChoiceRequired(false);
    setPushSetupIssue(null);
    setOfferSignIn(false);
    setPendingSignup(null);
  }, [open, user, initialColor, initialSize, product]);

  useEffect(() => {
    if (!open) return;
    if (!supportsBrowserPush()) {
      setPushConfigStatus("unsupported");
      return;
    }

    let active = true;
    setPushConfigStatus("checking");
    void notificationsApi
      .getPushPublicKey()
      .then(({ public_key }) => {
        if (!active) return;
        setPushPublicKey(public_key);
        setPushConfigStatus(public_key ? "ready" : "unavailable");
      })
      .catch((pushError: unknown) => {
        if (!active) return;
        setPushPublicKey(null);
        setPushConfigStatus("unavailable");
        setPushSetupIssue(
          formatApiErrorMessage(pushError, "Browser notifications could not be configured."),
        );
      });
    return () => {
      active = false;
    };
  }, [open]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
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

    const signup: WaitlistEntryCreateRequest = {
      product_id: product.id,
      ...parsed.data,
      selected_color: color || null,
      selected_size: size || null,
    };
    setPendingSignup(signup);
    setPushChoiceRequired(false);
    setPushSetupIssue(null);
    setOfferSignIn(false);
    setSubmitting(true);
    try {
      let pushSubscription: BrowserPushSubscription | null = null;
      if (supportsBrowserPush()) {
        if (pushConfigStatus !== "ready" || !pushPublicKey) {
          setPushSetupIssue(
            pushSetupIssue ?? "Browser notifications are not configured yet.",
          );
          setPushChoiceRequired(true);
          return;
        }

        let permissionGranted = false;
        try {
          permissionGranted = await requestBrowserPushPermission();
        } catch (pushError) {
          setPushSetupIssue(
            formatApiErrorMessage(pushError, "Browser notifications could not be enabled."),
          );
          setPushChoiceRequired(true);
          return;
        }

        if (!permissionGranted) {
          setPushSetupIssue("Browser notifications are blocked or were not allowed.");
          setPushChoiceRequired(true);
          setOfferSignIn(!user);
          return;
        }

        try {
          pushSubscription = await createBrowserPushSubscription(pushPublicKey);
        } catch (pushError) {
          setPushSetupIssue(
            formatApiErrorMessage(pushError, "Browser notifications could not be enabled."),
          );
          setPushChoiceRequired(true);
          return;
        }
      }

      await waitlistApi.create({
        ...signup,
        ...(pushSubscription ? { push_subscription: pushSubscription } : {}),
      });
      setSubmitted(true);
    } catch (err) {
      setError(formatApiErrorMessage(err, "Unable to join the waitlist."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinWithoutNotifications = async () => {
    if (!pendingSignup) return;
    setError(null);
    setSubmitting(true);
    try {
      await waitlistApi.create(pendingSignup);
      setSubmitted(true);
      setPushChoiceRequired(false);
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
            <Button
              type="submit"
              form={formId}
              loading={submitting}
              disabled={pushChoiceRequired}
            >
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
            you. Browser notifications will appear on this device when enabled. No inventory
            was reserved.
          </span>
        </InlineAlert>
      ) : (
        <form id={formId} onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <p className="text-sm leading-relaxed text-muted">
            Leave your contact details and we’ll keep your interest on file. Joining the
            waitlist does not place an order or reserve stock. On supported browsers, allow
            notifications to hear when this product becomes available.
          </p>
          {error && <InlineAlert tone="error">{error}</InlineAlert>}
          {pushChoiceRequired && (
            <div className="rounded-md border border-line bg-stone-light/60 p-4">
              <p className="text-sm leading-relaxed text-graphite">
                {pushSetupIssue}{" "}
                {offerSignIn
                  ? "You can sign in first or continue without browser alerts."
                  : "You can still join without browser alerts."}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {offerSignIn && (
                  <Link
                    href="/login"
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm font-medium text-graphite underline underline-offset-4 hover:text-navy"
                  >
                    Sign in
                  </Link>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  loading={submitting}
                  onClick={() => void handleJoinWithoutNotifications()}
                >
                  Join without notifications
                </Button>
              </div>
            </div>
          )}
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
