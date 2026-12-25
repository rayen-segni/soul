"use client";

import { useCallback, useState, type FormEvent } from "react";
import { AnimatePresence } from "framer-motion";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { productsApi } from "@/lib/api/client";
import { formatApiErrorMessage } from "@/lib/api/errors";
import { ProductCard } from "@/components/products/ProductCard";
import {
  ProductFilterDialog,
  type ProductCatalogFilters,
} from "@/components/products/ProductFilterDialog";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { Input } from "@/components/ui/Field";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import type {
  PaginatedResponse,
  ProductResponse,
  ProductSortField,
  SortDirection,
} from "@/types/api";

interface ProductCatalogClientProps {
  initialData: PaginatedResponse<ProductResponse> | null;
  initialError?: string | null;
}

const DEFAULT_FILTERS: ProductCatalogFilters = {
  search: "",
  reference: "",
  color: "",
  size: "",
  minPrice: "",
  maxPrice: "",
  sortValue: "created_at:desc",
};

const SORT_OPTIONS = [
  { value: "created_at:desc", label: "Newest" },
  { value: "unit_price:asc", label: "Price: Low to High" },
  { value: "unit_price:desc", label: "Price: High to Low" },
  { value: "name:asc", label: "Name: A–Z" },
];

type FilterChip = {
  key: "search" | "reference" | "color" | "size" | "price";
  label: string;
};

function getActiveFilterChips(filters: ProductCatalogFilters): FilterChip[] {
  const chips: FilterChip[] = [];
  if (filters.search.trim()) {
    chips.push({ key: "search", label: `Search: ${filters.search.trim()}` });
  }
  if (filters.reference.trim()) {
    chips.push({ key: "reference", label: `Reference: ${filters.reference.trim()}` });
  }
  if (filters.color) chips.push({ key: "color", label: `Color: ${filters.color}` });
  if (filters.size) chips.push({ key: "size", label: `Size: ${filters.size}` });
  if (filters.minPrice || filters.maxPrice) {
    chips.push({
      key: "price",
      label: `Price: ${filters.minPrice || "0"}–${filters.maxPrice || "Any"}`,
    });
  }
  return chips;
}

function removeFilter(
  filters: ProductCatalogFilters,
  key: FilterChip["key"],
): ProductCatalogFilters {
  if (key === "price") return { ...filters, minPrice: "", maxPrice: "" };
  return { ...filters, [key]: "" };
}

export function ProductCatalogClient({
  initialData,
  initialError = null,
}: ProductCatalogClientProps) {
  const [data, setData] = useState<PaginatedResponse<ProductResponse> | null>(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [appliedFilters, setAppliedFilters] =
    useState<ProductCatalogFilters>(DEFAULT_FILTERS);
  const [draftFilters, setDraftFilters] =
    useState<ProductCatalogFilters>(DEFAULT_FILTERS);
  const [filterError, setFilterError] = useState<string | null>(null);
  const [page, setPage] = useState(initialData?.page ?? 1);

  const fetchProducts = useCallback(
    async (targetPage: number, selectedFilters: ProductCatalogFilters) => {
      const [sortBy, sortOrder] = selectedFilters.sortValue.split(":") as [
        ProductSortField,
        SortDirection,
      ];
      setLoading(true);
      setError(null);
      try {
        const res = await productsApi.list({
          search: selectedFilters.search.trim() || undefined,
          reference: selectedFilters.reference.trim() || undefined,
          color: selectedFilters.color || undefined,
          size: selectedFilters.size || undefined,
          min_price: selectedFilters.minPrice || undefined,
          max_price: selectedFilters.maxPrice || undefined,
          sort_by: sortBy,
          sort_order: sortOrder,
          page: targetPage,
          page_size: 12,
        });
        setData(res);
        setPage(res.page);
      } catch (err) {
        setError(formatApiErrorMessage(err, "Unable to load products from the catalog."));
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const handleDraftChange = (field: keyof ProductCatalogFilters, value: string) => {
    setDraftFilters((current) => ({ ...current, [field]: value }));
    setFilterError(null);
  };

  const applyFilters = (nextFilters: ProductCatalogFilters) => {
    const minimum = nextFilters.minPrice ? Number(nextFilters.minPrice) : null;
    const maximum = nextFilters.maxPrice ? Number(nextFilters.maxPrice) : null;
    if (
      (minimum !== null && (!Number.isFinite(minimum) || minimum < 0)) ||
      (maximum !== null && (!Number.isFinite(maximum) || maximum < 0))
    ) {
      setFilterError("Enter valid, non-negative prices.");
      return;
    }
    if (minimum !== null && maximum !== null && minimum > maximum) {
      setFilterError("Minimum price cannot exceed maximum price.");
      return;
    }

    setAppliedFilters(nextFilters);
    setDraftFilters(nextFilters);
    setFilterError(null);
    setFiltersOpen(false);
    void fetchProducts(1, nextFilters);
  };

  const clearAllFilters = () => {
    const clearedFilters = { ...DEFAULT_FILTERS, sortValue: appliedFilters.sortValue };
    setAppliedFilters(clearedFilters);
    setDraftFilters(clearedFilters);
    setFilterError(null);
    setFiltersOpen(false);
    void fetchProducts(1, clearedFilters);
  };

  const handleOpenFilters = () => {
    setFilterError(null);
    setFiltersOpen(true);
  };

  const chips = getActiveFilterChips(appliedFilters);
  const optionProducts = [...(initialData?.items ?? []), ...(data?.items ?? [])];
  const colors = Array.from(
    new Set([
      ...optionProducts.flatMap((product) => product.available_colors),
      appliedFilters.color,
    ]),
  )
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
  const sizes = Array.from(
    new Set([
      ...optionProducts.flatMap((product) => product.available_sizes),
      appliedFilters.size,
    ]),
  )
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));

  return (
    <div className="shop-catalog flex flex-col gap-6">
      <div className="flex flex-col gap-4 border-y border-line py-5">
        <form
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            applyFilters(draftFilters);
          }}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="flex-1">
            <Input
              label="Search collection"
              name="search"
              placeholder="Search by name, reference, or description"
              value={draftFilters.search}
              onChange={(event) => handleDraftChange("search", event.target.value)}
            />
          </div>

          <div className="w-full sm:w-52">
            <CustomSelect
              label="Sort by"
              value={draftFilters.sortValue}
              onValueChange={(value) => handleDraftChange("sortValue", value)}
              options={SORT_OPTIONS}
            />
          </div>

          <div className="flex items-center gap-2">
            <Button type="submit" variant="primary" size="md">
              <Search className="h-4 w-4" aria-hidden="true" />
              Apply
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={handleOpenFilters}
              aria-expanded={filtersOpen}
              aria-haspopup="dialog"
              className="rounded-xs"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              Filters
              {chips.length > 0 && (
                <span className="ml-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-navy px-1.5 py-0.5 text-[10px] leading-none text-cloud">
                  {chips.length}
                </span>
              )}
            </Button>
          </div>
        </form>
      </div>

      <div className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center justify-between gap-4 text-xs uppercase tracking-[0.1em] text-muted">
          <span>
            {data ? `${data.total} ${data.total === 1 ? "item" : "items"}` : "Collection"}
          </span>
          {loading && <span aria-live="polite">Updating…</span>}
        </div>
        {chips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
            {chips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => {
                  const nextFilters = removeFilter(appliedFilters, chip.key);
                  setAppliedFilters(nextFilters);
                  setDraftFilters(nextFilters);
                  void fetchProducts(1, nextFilters);
                }}
                aria-label={`Remove ${chip.label} filter`}
                className="group inline-flex min-h-8 items-center gap-2 rounded-sm border border-line-strong bg-cloud px-2.5 text-xs text-graphite transition-colors hover:border-navy hover:bg-stone-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/25"
              >
                {chip.label}
                <X
                  className="h-3.5 w-3.5 text-muted transition-colors group-hover:text-navy"
                  aria-hidden="true"
                />
              </button>
            ))}
            <button
              type="button"
              onClick={clearAllFilters}
              className="px-1 text-xs font-medium text-navy underline underline-offset-4 hover:text-navy-hover"
            >
              Clear all
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <LoadingState label="Loading collection..." />
      ) : error ? (
        <ErrorState
          title="Could not load products"
          description={error}
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void fetchProducts(page, appliedFilters)}
            >
              Retry
            </Button>
          }
        />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title={chips.length > 0 ? "No matching items" : "Catalog is currently empty"}
          description={
            chips.length > 0
              ? "Adjust your search terms or filter criteria to browse available pieces."
              : "Active products published to the store catalog will appear here."
          }
          action={
            chips.length > 0 ? (
              <Button size="sm" variant="secondary" onClick={clearAllFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8">
            {data.items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          <Pagination
            page={data.page}
            totalPages={data.pages}
            onPageChange={(nextPage) => {
              void fetchProducts(nextPage, appliedFilters);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        </>
      )}

      <AnimatePresence>
        {filtersOpen && (
          <ProductFilterDialog
            filters={draftFilters}
            colors={colors}
            sizes={sizes}
            error={filterError}
            onChange={handleDraftChange}
            onClose={() => setFiltersOpen(false)}
            onApply={() => applyFilters(draftFilters)}
            onClear={() => {
              setDraftFilters({
                ...DEFAULT_FILTERS,
                sortValue: draftFilters.sortValue,
              });
              setFilterError(null);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
