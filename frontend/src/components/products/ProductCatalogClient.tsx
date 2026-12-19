"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { productsApi } from "@/lib/api/client";
import { formatApiErrorMessage } from "@/lib/api/errors";
import { ProductCard } from "@/components/products/ProductCard";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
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

const SORT_OPTIONS = [
  { value: "created_at:desc", label: "Newest" },
  { value: "unit_price:asc", label: "Price: Low to High" },
  { value: "unit_price:desc", label: "Price: High to Low" },
  { value: "name:asc", label: "Name: A–Z" },
];

export function ProductCatalogClient({
  initialData,
  initialError = null,
}: ProductCatalogClientProps) {
  const [data, setData] = useState<PaginatedResponse<ProductResponse> | null>(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [search, setSearch] = useState("");
  const [reference, setReference] = useState("");
  const [color, setColor] = useState("");
  const [size, setSize] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sortValue, setSortValue] = useState("created_at:desc");
  const [page, setPage] = useState(initialData?.page ?? 1);

  const isFirstRender = useRef(true);

  const fetchProducts = useCallback(
    async (targetPage: number) => {
      const [sortBy, sortOrder] = sortValue.split(":") as [ProductSortField, SortDirection];
      setLoading(true);
      setError(null);
      try {
        const res = await productsApi.list({
          search: search.trim() || undefined,
          reference: reference.trim() || undefined,
          color: color.trim() || undefined,
          size: size.trim() || undefined,
          min_price: minPrice.trim() || undefined,
          max_price: maxPrice.trim() || undefined,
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
    [search, reference, color, size, minPrice, maxPrice, sortValue],
  );

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    void fetchProducts(1);
  }, [sortValue, fetchProducts]);

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchProducts(1);
  };

  const handleReset = () => {
    setSearch("");
    setReference("");
    setColor("");
    setSize("");
    setMinPrice("");
    setMaxPrice("");
    setSortValue("created_at:desc");
    setPage(1);
    setLoading(true);
    setError(null);
    void productsApi
      .list({ page: 1, page_size: 12, sort_by: "created_at", sort_order: "desc" })
      .then((res) => setData(res))
      .catch((err) => setError(formatApiErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  const hasActiveFilters = Boolean(
    search.trim() ||
      reference.trim() ||
      color.trim() ||
      size.trim() ||
      minPrice.trim() ||
      maxPrice.trim(),
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 border border-line bg-cloud p-4 sm:p-5">
        <form onSubmit={handleApplyFilters} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Input
              label="Search collection"
              name="search"
              placeholder="Search by name, reference, or description"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="w-full sm:w-52">
            <Select
              label="Sort by"
              name="sort"
              value={sortValue}
              onChange={(e) => setSortValue(e.target.value)}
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
              onClick={() => setFiltersOpen((prev) => !prev)}
              aria-expanded={filtersOpen}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              Filters
            </Button>
          </div>
        </form>

        {filtersOpen && (
          <form
            onSubmit={handleApplyFilters}
            className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <Input
              label="Reference"
              name="reference"
              placeholder="SOUL-HD-001"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
            <Input
              label="Color"
              name="color"
              placeholder="Black, Sand..."
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
            <Input
              label="Size"
              name="size"
              placeholder="S, M, L, XL"
              value={size}
              onChange={(e) => setSize(e.target.value)}
            />
            <Input
              label="Min price"
              name="min_price"
              type="number"
              min="0"
              step="0.01"
              placeholder="0"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
            />
            <Input
              label="Max price"
              name="max_price"
              type="number"
              min="0"
              step="0.01"
              placeholder="500"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
            />

            <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-5">
              <Button type="submit" size="sm" variant="primary">
                Apply filters
              </Button>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.08em] text-muted hover:text-navy cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear all
                </button>
              )}
            </div>
          </form>
        )}
      </div>

      <div className="flex items-center justify-between text-xs uppercase tracking-[0.1em] text-muted">
        <span>
          {data ? `${data.total} ${data.total === 1 ? "item" : "items"}` : "Collection"}
        </span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleReset}
            className="text-navy underline underline-offset-4 cursor-pointer"
          >
            Reset filters
          </button>
        )}
      </div>

      {loading ? (
        <LoadingState label="Loading collection..." />
      ) : error ? (
        <ErrorState
          title="Could not load products"
          description={error}
          action={
            <Button size="sm" variant="secondary" onClick={() => void fetchProducts(page)}>
              Retry
            </Button>
          }
        />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title={hasActiveFilters ? "No matching items" : "Catalog is currently empty"}
          description={
            hasActiveFilters
              ? "Adjust your search terms or filter criteria to browse available pieces."
              : "Active products published to the store catalog will appear here."
          }
          action={
            hasActiveFilters ? (
              <Button size="sm" variant="secondary" onClick={handleReset}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          <Pagination
            page={data.page}
            totalPages={data.pages}
            onPageChange={(nextPage) => {
              void fetchProducts(nextPage);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        </>
      )}
    </div>
  );
}
