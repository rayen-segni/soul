"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus } from "lucide-react";
import { getProductGallery } from "@/config/media";
import { ProductGallery } from "@/components/products/ProductGallery";
import { SizeRecommendationTool } from "@/components/products/SizeRecommendationTool";
import { Button } from "@/components/ui/Button";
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
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
      <div className="lg:col-span-7">
        <ProductGallery images={gallery} />
      </div>

      <div className="flex flex-col gap-6 lg:col-span-5">
        <div className="border border-line bg-cloud p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <p className="text-[11px] uppercase tracking-[0.14em] text-mushroom">
              {product.reference}
            </p>
            <span className="border border-line bg-stone-light px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] text-navy">
              Preorder
            </span>
          </div>

          <h1 className="mt-2 font-heading text-2xl font-medium leading-tight text-graphite sm:text-3xl">
            {product.name}
          </h1>

          <div className="mt-4 flex items-baseline justify-between gap-4 border-b border-line pb-5">
            <PriceDisplay amount={product.unit_price} className="text-xl" />
            <span
              className={cn(
                "text-xs uppercase tracking-[0.08em]",
                isAvailable ? "text-success" : "text-danger",
              )}
            >
              {isAvailable ? `${product.quantity} available` : "Out of stock"}
            </span>
          </div>

          {product.description && (
            <p className="mt-5 text-sm leading-relaxed text-muted">{product.description}</p>
          )}

          {/* Color selector */}
          {product.available_colors.length > 0 && (
            <div className="mt-6">
              <div className="flex items-center justify-between text-xs uppercase tracking-[0.1em]">
                <span className="font-medium text-graphite">Color</span>
                <span className="text-muted">{selectedColor}</span>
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
                        "inline-flex items-center gap-2 border px-3.5 py-2 text-xs transition-colors cursor-pointer",
                        active
                          ? "border-navy bg-navy text-cloud"
                          : "border-line-strong bg-cloud text-graphite hover:border-navy",
                      )}
                    >
                      {hex && (
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: hex }}
                          className="h-3 w-3 border border-cloud/40"
                        />
                      )}
                      {color}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Size selector */}
          {product.available_sizes.length > 0 && (
            <div className="mt-6">
              <div className="flex items-center justify-between text-xs uppercase tracking-[0.1em]">
                <span className="font-medium text-graphite">Size</span>
                <span className="text-muted">{selectedSize}</span>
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
                        "min-w-12 border px-3.5 py-2 text-xs font-medium uppercase tracking-[0.06em] transition-colors cursor-pointer",
                        active
                          ? "border-navy bg-navy text-cloud"
                          : "border-line-strong bg-cloud text-graphite hover:border-navy",
                      )}
                    >
                      {size}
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
          <div className="mt-6 border-t border-line pt-5">
            <span className="text-xs font-medium uppercase tracking-[0.1em] text-graphite">
              Quantity
            </span>
            <div className="mt-2.5 inline-flex items-center border border-line-strong bg-cloud">
              <button
                type="button"
                onClick={handleDecrement}
                disabled={!isAvailable || quantity <= 1}
                aria-label="Decrease quantity"
                className="inline-flex h-10 w-10 items-center justify-center text-graphite transition-colors hover:bg-stone-light disabled:opacity-40 cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span
                aria-live="polite"
                className="min-w-12 px-2 text-center text-sm font-medium tabular-nums text-navy"
              >
                {quantity}
              </span>
              <button
                type="button"
                onClick={handleIncrement}
                disabled={!isAvailable || quantity >= product.quantity}
                aria-label="Increase quantity"
                className="inline-flex h-10 w-10 items-center justify-center text-graphite transition-colors hover:bg-stone-light disabled:opacity-40 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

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
              disabled={!isAvailable}
              onClick={handlePreorder}
            >
              {isAvailable ? "Proceed to Preorder" : "Currently Unavailable"}
            </Button>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-muted">
            Preorders reserve available quantity without collecting payment online. Final pricing
            is calculated on the server upon submission.
          </p>
        </div>
      </div>
    </div>
  );
}
