"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { CheckCircle2 } from "lucide-react";
import { getProductImage } from "@/config/media";
import { useAuth } from "@/features/auth/AuthContext";
import { ordersApi } from "@/lib/api/client";
import { formatApiErrorMessage } from "@/lib/api/errors";
import {
  authenticatedOrderSchema,
  guestCustomerSchema,
} from "@/lib/validation/schemas";
import { formatDateTime } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Field";
import { PriceDisplay } from "@/components/ui/PriceDisplay";
import { InlineAlert, OrderStatusBadge } from "@/components/ui/States";
import type { OrderResponse, ProductResponse } from "@/types/api";

interface PreorderClientProps {
  product: ProductResponse;
  initialQuantity: number;
  initialColor: string;
  initialSize: string;
}

export function PreorderClient({
  product,
  initialQuantity,
  initialColor,
  initialSize,
}: PreorderClientProps) {
  const { user } = useAuth();
  const image = getProductImage(product);

  const safeQuantity = Math.max(1, Math.min(initialQuantity, Math.max(1, product.quantity)));
  const selectedColor =
    initialColor && product.available_colors.includes(initialColor)
      ? initialColor
      : product.available_colors[0] ?? null;
  const selectedSize =
    initialSize && product.available_sizes.includes(initialSize)
      ? initialSize
      : product.available_sizes[0] ?? null;

  // Authenticated mode uses saved contact details and asks for delivery details.
  const [authDeliveryNumber, setAuthDeliveryNumber] = useState(
    user?.phone ?? "",
  );
  const [authDeliveryAddress, setAuthDeliveryAddress] = useState(
    user?.home_address ?? "",
  );

  // Guest mode collects customer snapshot
  const [guest, setGuest] = useState({
    first_name: "",
    last_name: "",
    age: "",
    phone: "",
    delivery_address: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderResponse | null>(null);

  const isWaitlist = product.order_type === "WAITLIST";
  const isOrder = product.order_type === "ORDER";
  const estimatedSubtotal =
    product.unit_price === null
      ? null
      : Number.parseFloat(product.unit_price) * safeQuantity;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || confirmedOrder) return;
    setError(null);

    if (isWaitlist) {
      setError("Waitlist products do not accept orders.");
      return;
    }
    if (!product.is_active || product.quantity < safeQuantity) {
      setError("Insufficient available quantity for this preorder.");
      return;
    }

    if (user) {
      const parsed = authenticatedOrderSchema.safeParse({
        delivery_number: authDeliveryNumber,
        delivery_address: authDeliveryAddress,
      });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? "Delivery address is required.");
        return;
      }

      setSubmitting(true);
      try {
        const order = await ordersApi.createAuthenticated({
          product_id: product.id,
          quantity: safeQuantity,
          selected_color: selectedColor,
          selected_size: selectedSize,
          delivery_number: parsed.data.delivery_number,
          delivery_address: parsed.data.delivery_address,
        });
        setConfirmedOrder(order);
      } catch (err) {
        setError(formatApiErrorMessage(err, "Unable to submit your preorder."));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const parsedGuest = guestCustomerSchema.safeParse(guest);
    if (!parsedGuest.success) {
      setError(parsedGuest.error.issues[0]?.message ?? "Please review your customer information.");
      return;
    }

    setSubmitting(true);
    try {
      const order = await ordersApi.createGuest({
        product_id: product.id,
        quantity: safeQuantity,
        selected_color: selectedColor,
        selected_size: selectedSize,
        customer: parsedGuest.data,
      });
      setConfirmedOrder(order);
    } catch (err) {
      setError(formatApiErrorMessage(err, "Unable to submit guest preorder."));
    } finally {
      setSubmitting(false);
    }
  };

  if (isWaitlist) {
    return (
      <div className="mx-auto max-w-2xl border border-line bg-cloud p-6 sm:p-10">
        <h1 className="font-heading text-2xl font-medium text-navy">
          This product is on the waitlist.
        </h1>
        <p className="mt-2 text-sm text-muted">
          Waitlist products do not accept orders or reserve inventory.
        </p>
        <Link href="/shop" className="mt-6 inline-flex">
          <Button variant="secondary">Return to collection</Button>
        </Link>
      </div>
    );
  }

  if (confirmedOrder) {
    return (
      <div className="mx-auto max-w-2xl border border-line bg-cloud p-6 sm:p-10">
        <div className="flex items-center gap-3 text-success">
          <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
          <p className="text-xs font-semibold uppercase tracking-[0.14em]">
            {isOrder ? "Order request submitted" : "Pre-Order submitted"}
          </p>
        </div>

        <h1 className="mt-3 font-heading text-2xl font-medium text-navy sm:text-3xl">
          Your {isOrder ? "order request" : "pre-order"} is recorded.
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          No payment has been collected. Our team will handle confirmation according to this
          preorder status.
        </p>

        <dl className="mt-8 grid gap-4 border-y border-line py-6 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[11px] uppercase tracking-[0.1em] text-mushroom">
              Order ID
            </dt>
            <dd className="mt-1 break-all font-mono text-xs text-graphite">
              {confirmedOrder.id}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-[0.1em] text-mushroom">Status</dt>
            <dd className="mt-1">
              <OrderStatusBadge status={confirmedOrder.status} />
            </dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-[0.1em] text-mushroom">Item</dt>
            <dd className="mt-1 text-graphite">
              {product.name} ({product.reference})
            </dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-[0.1em] text-mushroom">
              Selection
            </dt>
            <dd className="mt-1 text-graphite">
              Qty {confirmedOrder.quantity}
              {confirmedOrder.selected_color ? ` · ${confirmedOrder.selected_color}` : ""}
              {confirmedOrder.selected_size ? ` · ${confirmedOrder.selected_size}` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-[0.1em] text-mushroom">
              Customer
            </dt>
            <dd className="mt-1 text-graphite">
              {confirmedOrder.customer_first_name} {confirmedOrder.customer_last_name}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-[0.1em] text-mushroom">
              Delivery number
            </dt>
            <dd className="mt-1 text-graphite">{confirmedOrder.delivery_number}</dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-[0.1em] text-mushroom">
              Delivery address
            </dt>
            <dd className="mt-1 text-graphite">{confirmedOrder.delivery_address}</dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-[0.1em] text-mushroom">
              Server-calculated total
            </dt>
            <dd className="mt-1">
              <PriceDisplay amount={confirmedOrder.total_price} className="text-base" />
            </dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-[0.1em] text-mushroom">
              Submitted at
            </dt>
            <dd className="mt-1 text-graphite">
              {formatDateTime(confirmedOrder.created_at)}
            </dd>
          </div>
        </dl>

        <div className="mt-8 flex flex-wrap gap-3">
          {user && (
            <Link href="/account">
              <Button variant="primary">View order history</Button>
            </Link>
          )}
          <Link href="/shop">
            <Button variant="secondary">Continue browsing</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-6 border border-line bg-cloud p-6 sm:p-8"
          noValidate
        >
          <div className="border-b border-line pb-4">
            <p className="text-[11px] uppercase tracking-[0.14em] text-mushroom">
              {user
                ? isOrder
                  ? "Authenticated order"
                  : "Authenticated pre-order"
                : isOrder
                  ? "Guest order"
                  : "Guest pre-order"}
            </p>
            <h1 className="mt-1 font-heading text-2xl font-medium text-navy">
              {isOrder ? "Confirm order details" : "Confirm pre-order details"}
            </h1>
            <p className="mt-1.5 text-sm text-muted">
              {user
                ? "Your account details are saved automatically. Confirm the number we should call for delivery."
                : `No account is required to place this ${isOrder ? "order" : "pre-order"}. Provide your contact details below.`}
            </p>
          </div>

          {user ? (
            <div className="flex flex-col gap-5">
              <div className="grid gap-3 border border-line bg-stone-light/60 p-4 text-sm sm:grid-cols-2">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.12em] text-mushroom">
                    Account holder
                  </span>
                  <p className="mt-0.5 font-medium text-graphite">
                    {user.first_name} {user.last_name}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-[0.12em] text-mushroom">
                    Phone / Age
                  </span>
                  <p className="mt-0.5 text-graphite">
                    {user.phone} · {user.age} yrs
                  </p>
                </div>
              </div>

              <Input
                label="Delivery phone number"
                name="delivery_number"
                type="tel"
                autoComplete="tel"
                hint="Your saved phone is prefilled. Enter another number if delivery calls should go elsewhere."
                value={authDeliveryNumber}
                onChange={(e) => setAuthDeliveryNumber(e.target.value)}
                required
              />

              <Textarea
                label="Delivery address"
                name="delivery_address"
                rows={3}
                placeholder="Street, building, city"
                value={authDeliveryAddress}
                onChange={(e) => setAuthDeliveryAddress(e.target.value)}
                required
              />
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="First name"
                  name="first_name"
                  autoComplete="given-name"
                  value={guest.first_name}
                  onChange={(e) => setGuest((g) => ({ ...g, first_name: e.target.value }))}
                  required
                />
                <Input
                  label="Last name"
                  name="last_name"
                  autoComplete="family-name"
                  value={guest.last_name}
                  onChange={(e) => setGuest((g) => ({ ...g, last_name: e.target.value }))}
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
                  value={guest.age}
                  onChange={(e) => setGuest((g) => ({ ...g, age: e.target.value }))}
                  required
                />
                <Input
                  label="Delivery phone number"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="+21620123456"
                  hint="We’ll use this number to contact you about delivery."
                  value={guest.phone}
                  onChange={(e) => setGuest((g) => ({ ...g, phone: e.target.value }))}
                  required
                />
              </div>

              <Textarea
                label="Delivery address"
                name="delivery_address"
                rows={3}
                placeholder="Street, building, city"
                value={guest.delivery_address}
                onChange={(e) =>
                  setGuest((g) => ({ ...g, delivery_address: e.target.value }))
                }
                required
              />

              <p className="text-xs text-muted">
                Already have an account?{" "}
                <Link
                  href={`/login?next=${encodeURIComponent(
                    `/preorder?product_id=${product.id}&quantity=${safeQuantity}${
                      selectedColor ? `&color=${encodeURIComponent(selectedColor)}` : ""
                    }${selectedSize ? `&size=${encodeURIComponent(selectedSize)}` : ""}`,
                  )}`}
                  className="font-medium text-navy underline underline-offset-4"
                >
                  Sign in
                </Link>{" "}
                to use your saved profile.
              </p>
            </div>
          )}

          {error && <InlineAlert tone="error">{error}</InlineAlert>}

          <InlineAlert tone="info">
            Submitting this form places a <strong>{isOrder ? "order" : "pre-order"}</strong>. Payment is not collected
            online. Final unit and total prices are computed on the server.
          </InlineAlert>

          <Button
            type="submit"
            size="lg"
            fullWidth
            loading={submitting}
            disabled={!product.is_active || product.quantity < safeQuantity}
          >
            {isOrder ? "Submit order" : "Submit pre-order"}
          </Button>
        </form>
      </div>

      {/* Order Summary */}
      <aside className="lg:col-span-5">
        <div className="border border-line bg-cloud p-6">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-mushroom">
            Order summary
          </h2>

          <div className="mt-5 flex gap-4 border-b border-line pb-5">
            <div className="relative h-24 w-20 shrink-0 overflow-hidden border border-line bg-stone-light">
              <Image
                src={image.src}
                alt={image.alt}
                fill
                unoptimized
                sizes="80px"
                className="object-cover"
              />
            </div>

            <div className="flex flex-1 flex-col justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[0.12em] text-mushroom">
                  {product.reference}
                </p>
                <p className="mt-0.5 font-heading text-sm font-medium text-graphite">
                  {product.name}
                </p>
              </div>
              {product.unit_price !== null && (
                <PriceDisplay amount={product.unit_price} className="text-sm" />
              )}
            </div>
          </div>

          <dl className="mt-5 flex flex-col gap-2.5 text-sm">
            {selectedColor && (
              <div className="flex justify-between">
                <dt className="text-muted">Color</dt>
                <dd className="text-graphite">{selectedColor}</dd>
              </div>
            )}
            {selectedSize && (
              <div className="flex justify-between">
                <dt className="text-muted">Size</dt>
                <dd className="text-graphite">{selectedSize}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted">Quantity</dt>
              <dd className="tabular-nums text-graphite">{safeQuantity}</dd>
            </div>
            {estimatedSubtotal !== null && (
              <div className="mt-2 flex justify-between border-t border-line pt-4 font-medium">
                <dt className="text-graphite">Estimated total</dt>
                <dd>
                  <PriceDisplay amount={estimatedSubtotal} className="text-base" />
                </dd>
              </div>
            )}
          </dl>

          <p className="mt-4 text-[11px] leading-relaxed text-muted">
            Authoritative pricing and inventory validation are enforced by the backend inside a
            database transaction.
          </p>
        </div>
      </aside>
    </div>
  );
}
