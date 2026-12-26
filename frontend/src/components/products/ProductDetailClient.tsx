"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Minus, Plus } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { getProductGallery } from "@/config/media";
import { WaitlistSignupModal } from "@/components/orders/WaitlistSignupModal";
import { ProductGallery } from "@/components/products/ProductGallery";
import { SizeRecommendationTool } from "@/components/products/SizeRecommendationTool";
import { Button } from "@/components/ui/Button";
import { LUXURY_EASE } from "@/components/ui/MotionPrimitives";
import { PriceDisplay } from "@/components/ui/PriceDisplay";
import { InlineAlert } from "@/components/ui/States";
import { cn, getColorSwatchHex } from "@/lib/utils/format";
import type { ProductResponse } from "@/types/api";

export function ProductDetailClient({ product }: { product: ProductResponse }) {
  const router = useRouter();
  const gallery = getProductGallery(product);

  const [selectedColor, setSelectedColor] = useState<string>(
    product.available_colors[0] ?? "",
  );
  const [selectedSize, setSelectedSize] = useState<string>(
    product.available_sizes[0] ?? "",
  );
  const [quantity, setQuantity] = useState<number>(1);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [waitlistOpen, setWaitlistOpen] = useState(false);

  const isWaitlist = product.order_type === "WAITLIST";
  const isAvailable = product.is_active && product.quantity > 0;

  const handleDecrement = () => {
    setQuantity((q) => Math.max(1, q - 1));
    setValidationError(null);
  };

  const handleIncrement = () => {
    setQuantity((q) => Math.min(product.quantity, q + 1));
    setValidationError(null);
  };

  const handlePreorder = () => {
    if (!isAvailable) {
      setValidationError("This product is currently unavailable for preorder.");
      return;
    }
    if (product.available_colors.length > 0 && !selectedColor) {
      setValidationError("Select a color before proceeding.");
      return;
    }
    if (product.available_sizes.length > 0 && !selectedSize) {
      setValidationError("Select a size before proceeding.");
      return;
    }
    if (quantity < 1 || quantity > product.quantity) {
      setValidationError(`Quantity must be between 1 and ${product.quantity}.`);
      return;
    }

    const params = new URLSearchParams({
      product_id: product.id,
      quantity: String(quantity),
    });
    if (selectedColor) params.set("color", selectedColor);
    if (selectedSize) params.set("size", selectedSize);

    router.push(`/preorder?${params.toString()}`);
  };

  return (
    <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-12 xl:gap-16">
      <div className="lg:col-span-7">
        <ProductGallery images={gallery} productName={product.name} />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.1, ease: LUXURY_EASE }}
        className="flex flex-col gap-6 lg:col-span-5 lg:sticky lg:top-24 lg:self-start"
      >
        <div className="rounded-md border border-line bg-cloud p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted">
              {product.reference}
            </p>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.1em]",
                isWaitlist && product.is_active
                  ? "border-line bg-stone-light text-graphite"
                  : isAvailable
                  ? "border-line bg-stone-light text-graphite"
                  : "border-danger/20 bg-danger-bg text-danger",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  isWaitlist && product.is_active || isAvailable
                    ? "bg-graphite"
                    : "bg-danger",
                )}
              />
              {isWaitlist && product.is_active
                ? "Waitlist"
                : isAvailable
                  ? product.order_type === "ORDER"
                    ? "Order"
                    : "Pre-Order"
                  : "Unavailable"}
            </span>
          </div>

          <h1 className="mt-3 font-heading text-3xl font-medium leading-tight tracking-[-0.04em] text-graphite sm:text-4xl">
            {product.name}
          </h1>

          {!isWaitlist && product.unit_price !== null && (
            <div className="mt-5 flex flex-wrap items-baseline justify-between gap-3 border-y border-line py-4">
              <PriceDisplay amount={product.unit_price} className="text-2xl font-medium" />
              <span
                className={cn(
                  "text-[10px] font-medium uppercase tracking-[0.12em]",
                  isAvailable ? "text-muted" : "text-danger",
                )}
              >
                {isAvailable ? `${product.quantity} available` : "Out of stock"}
              </span>
            </div>
          )}
          {isWaitlist && (
            <p className="mt-5 border-y border-line py-4 text-sm text-muted">
              Register your interest. No payment or inventory reservation is involved.
            </p>
          )}

          {product.description && (
            <p className="mt-5 text-sm leading-relaxed text-muted">{product.description}</p>
          )}

          {/* Color selector */}
          {product.available_colors.length > 0 && (
            <div className="mt-7">
              <div className="flex items-center justify-between text-xs uppercase tracking-[0.1em]">
                <span className="font-medium text-graphite">Color</span>
                <AnimatePresence mode="wait">
                  <motion.span
                    key={selectedColor}
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -3 }}
                    transition={{ duration: 0.2, ease: LUXURY_EASE }}
                    className="text-muted"
                  >
                    {selectedColor}
                  </motion.span>
                </AnimatePresence>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Color">
                {product.available_colors.map((color) => {
                  const hex = getColorSwatchHex(color);
                  const active = selectedColor === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setSelectedColor(color);
                        setValidationError(null);
                      }}
                      className={cn(
                        "relative inline-flex items-center gap-2 rounded-xs border px-3.5 py-2.5 text-xs transition-all duration-200 ease-out active:scale-[0.98] cursor-pointer",
                        active
                          ? "border-navy text-cloud"
                          : "border-line-strong bg-cloud text-graphite hover:border-navy",
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="active-color-indicator"
                          transition={{ duration: 0.28, ease: LUXURY_EASE }}
                          className="absolute inset-0 bg-navy"
                          aria-hidden="true"
                        />
                      )}
                      {hex && (
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: hex }}
                          className="relative z-10 h-3 w-3 border border-cloud/40 transition-transform duration-200"
                        />
                      )}
                      <span className="relative z-10">{color}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Size selector */}
          {product.available_sizes.length > 0 && (
            <div className="mt-7">
              <div className="flex items-center justify-between text-xs uppercase tracking-[0.1em]">
                <span className="font-medium text-graphite">Size</span>
                <AnimatePresence mode="wait">
                  <motion.span
                    key={selectedSize}
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -3 }}
                    transition={{ duration: 0.2, ease: LUXURY_EASE }}
                    className="text-muted"
                  >
                    {selectedSize}
                  </motion.span>
                </AnimatePresence>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Size">
                {product.available_sizes.map((size) => {
                  const active = selectedSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setSelectedSize(size);
                        setValidationError(null);
                      }}
                      className={cn(
                        "relative min-w-12 rounded-xs border px-3.5 py-2.5 text-xs font-medium uppercase tracking-[0.06em] transition-all duration-200 ease-out active:scale-[0.98] cursor-pointer",
                        active
                          ? "border-navy text-cloud"
                          : "border-line-strong bg-cloud text-graphite hover:border-navy",
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="active-size-indicator"
                          transition={{ duration: 0.28, ease: LUXURY_EASE }}
                          className="absolute inset-0 bg-navy"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{size}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Size Recommendation Tool */}
          {product.available_sizes.length > 0 && (
            <div className="mt-5">
              <SizeRecommendationTool
                productName={product.name}
                productReference={product.reference}
                availableSizes={product.available_sizes}
                onApplySize={(size) => {
                  setSelectedSize(size);
                  setValidationError(null);
                }}
              />
            </div>
          )}

          {/* Quantity selector */}
          {!isWaitlist && (
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                Quantity
              </span>
              <div className="inline-flex items-center overflow-hidden rounded-xs border border-line-strong bg-cloud">
                <button
                  type="button"
                  onClick={handleDecrement}
                  disabled={!isAvailable || quantity <= 1}
                  aria-label="Decrease quantity"
                  className="inline-flex h-11 w-11 items-center justify-center text-graphite transition-colors hover:bg-stone-light disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <span
                  aria-live="polite"
                  className="min-w-12 px-2 text-center text-sm font-medium tabular-nums text-graphite"
                >
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={handleIncrement}
                  disabled={!isAvailable || quantity >= product.quantity}
                  aria-label="Increase quantity"
                  className="inline-flex h-11 w-11 items-center justify-center text-graphite transition-colors hover:bg-stone-light disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {validationError && (
            <InlineAlert tone="error" className="mt-5">
              {validationError}
            </InlineAlert>
          )}

          <div className="mt-6">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              disabled={isWaitlist ? !product.is_active : !isAvailable}
              onClick={() => {
                if (isWaitlist) {
                  setWaitlistOpen(true);
                } else {
                  handlePreorder();
                }
              }}
            >
              {isWaitlist && product.is_active ? (
                "Join the waitlist"
              ) : isAvailable ? (
                <>
                  <span>
                    {product.order_type === "ORDER" ? "Proceed to Order" : "Proceed to Pre-Order"}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </>
              ) : (
                "Currently Unavailable"
              )}
            </Button>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-muted">
            {isWaitlist
              ? "Waitlist signup records your interest only. It does not reserve inventory."
              : product.order_type === "ORDER"
                ? "Orders reserve available quantity without collecting payment online. Final pricing is calculated on the server."
                : "Pre-orders reserve available quantity without collecting payment online. Final pricing is calculated on the server upon submission."}
          </p>
        </div>
      </motion.div>
      {isWaitlist && (
        <WaitlistSignupModal
          product={product}
          open={waitlistOpen}
          initialColor={selectedColor}
          initialSize={selectedSize}
          onClose={() => setWaitlistOpen(false)}
        />
      )}
    </div>
  );
}
