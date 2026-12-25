"use client";

import { useEffect, useRef } from "react";
import type { KeyboardEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";

export interface ProductCatalogFilters {
  search: string;
  reference: string;
  color: string;
  size: string;
  minPrice: string;
  maxPrice: string;
  sortValue: string;
}

interface ProductFilterDialogProps {
  filters: ProductCatalogFilters;
  colors: string[];
  sizes: string[];
  error: string | null;
  onChange: (field: keyof ProductCatalogFilters, value: string) => void;
  onClose: () => void;
  onApply: () => void;
  onClear: () => void;
}

function countFilters(filters: ProductCatalogFilters): number {
  return [
    filters.search.trim(),
    filters.reference.trim(),
    filters.color,
    filters.size,
    filters.minPrice || filters.maxPrice,
  ].filter(Boolean).length;
}

export function ProductFilterDialog({
  filters,
  colors,
  sizes,
  error,
  onChange,
  onClose,
  onApply,
  onClear,
}: ProductFilterDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, []);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== "Tab") return;

    const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    if (!focusable?.length) {
      event.preventDefault();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) {
      event.preventDefault();
      return;
    }
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const activeCount = countFilters(filters);

  return (
    <motion.div
      key="product-filter-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.18 }}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-navy/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-filter-title"
        aria-describedby="product-filter-description"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        initial={{ opacity: 0, y: reduceMotion ? 0 : 18, scale: reduceMotion ? 1 : 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: reduceMotion ? 0 : 12, scale: reduceMotion ? 1 : 0.99 }}
        transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-xl border border-line bg-cloud shadow-[0_24px_80px_rgba(15,25,33,0.24)] sm:max-w-[640px] sm:rounded-xl"
      >
          <div className="flex items-start justify-between gap-6 border-b border-line px-5 py-5 sm:px-7">
            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-mushroom">
                Refine the collection
              </p>
              <h2
                id="product-filter-title"
                className="mt-1 font-heading text-2xl font-medium text-navy"
              >
                Filters
              </h2>
              <p id="product-filter-description" className="mt-1 text-xs text-muted">
                Choose your options, then apply them together.
              </p>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close filters"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xs border border-line text-graphite transition-colors hover:border-navy hover:bg-stone-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/25"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              onApply();
            }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="grid gap-6 overflow-y-auto px-5 py-6 sm:grid-cols-2 sm:px-7">
              <div className="sm:col-span-2">
                <Input
                  label="Product reference"
                  name="filter-reference"
                  placeholder="e.g. SOUL-HD-001"
                  value={filters.reference}
                  onChange={(event) => onChange("reference", event.target.value)}
                />
              </div>

              <fieldset>
                <legend className="text-xs font-medium uppercase tracking-[0.08em] text-graphite">
                  Available colors
                </legend>
                {colors.length > 0 ? (
                  <div role="group" aria-label="Available colors" className="mt-2.5 flex flex-wrap gap-2">
                    {colors.map((color) => {
                      const selected = filters.color === color;
                      return (
                        <button
                          key={color}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => onChange("color", selected ? "" : color)}
                          className={[
                            "inline-flex min-h-9 items-center gap-1.5 rounded-sm border px-3 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/25",
                            selected
                              ? "border-navy bg-navy text-cloud"
                              : "border-line-strong bg-cloud text-graphite hover:border-navy",
                          ].join(" ")}
                        >
                          {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                          {color}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-muted">No color options are published yet.</p>
                )}
                <div className="mt-3">
                  <Input
                    label="Color name"
                    name="filter-color"
                    hint="Choose an option above or enter another color."
                    placeholder="Enter a color"
                    value={filters.color}
                    onChange={(event) => onChange("color", event.target.value)}
                  />
                </div>
              </fieldset>

              <fieldset>
                <legend className="text-xs font-medium uppercase tracking-[0.08em] text-graphite">
                  Available sizes
                </legend>
                {sizes.length > 0 ? (
                  <div role="group" aria-label="Available sizes" className="mt-2.5 flex flex-wrap gap-2">
                    {sizes.map((size) => {
                      const selected = filters.size === size;
                      return (
                        <button
                          key={size}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => onChange("size", selected ? "" : size)}
                          className={[
                            "inline-flex min-h-9 min-w-10 items-center justify-center gap-1 rounded-sm border px-3 text-xs font-medium uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/25",
                            selected
                              ? "border-navy bg-navy text-cloud"
                              : "border-line-strong bg-cloud text-graphite hover:border-navy",
                          ].join(" ")}
                        >
                          {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                          {size}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-muted">No size options are published yet.</p>
                )}
                <div className="mt-3">
                  <Input
                    label="Size"
                    name="filter-size"
                    hint="Choose an option above or enter another size."
                    placeholder="Enter a size"
                    value={filters.size}
                    onChange={(event) => onChange("size", event.target.value)}
                  />
                </div>
              </fieldset>

              <div className="sm:col-span-2">
                <p className="text-xs font-medium uppercase tracking-[0.08em] text-graphite">
                  Price range
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-3">
                  <Input
                    label="Minimum price"
                    name="filter-min-price"
                    aria-label="Minimum price"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="From"
                    value={filters.minPrice}
                    onChange={(event) => onChange("minPrice", event.target.value)}
                  />
                  <Input
                    label="Maximum price"
                    name="filter-max-price"
                    aria-label="Maximum price"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="To"
                    value={filters.maxPrice}
                    onChange={(event) => onChange("maxPrice", event.target.value)}
                  />
                </div>
              </div>

              {error && (
                <p role="alert" className="text-sm font-medium text-danger sm:col-span-2">
                  {error}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-line bg-cloud px-5 py-4 sm:px-7">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={activeCount === 0}
                onClick={onClear}
              >
                Clear all
              </Button>
              <Button type="submit" variant="primary" size="md">
                Apply filters{activeCount > 0 ? ` (${activeCount})` : ""}
              </Button>
            </div>
          </form>
      </motion.div>
    </motion.div>
  );
}
