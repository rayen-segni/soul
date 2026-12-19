"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils/format";

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  className?: string;
}

export function Pagination({ page, totalPages, onPageChange, className }: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages: number[] = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  for (let i = start; i <= end; i++) {
    pages.push(i);
  }

  return (
    <nav
      aria-label="Pagination"
      className={cn("flex items-center justify-center gap-1.5 pt-8", className)}
    >
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
        className="inline-flex h-9 w-9 items-center justify-center border border-line-strong bg-cloud text-graphite transition-colors hover:border-navy disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>

      {pages.map((num) => (
        <button
          key={num}
          type="button"
          onClick={() => onPageChange(num)}
          aria-current={num === page ? "page" : undefined}
          className={cn(
            "inline-flex h-9 min-w-9 items-center justify-center border px-3 text-xs font-medium tabular-nums transition-colors cursor-pointer",
            num === page
              ? "border-navy bg-navy text-cloud"
              : "border-line-strong bg-cloud text-graphite hover:border-navy",
          )}
        >
          {num}
        </button>
      ))}

      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Next page"
        className="inline-flex h-9 w-9 items-center justify-center border border-line-strong bg-cloud text-graphite transition-colors hover:border-navy disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </nav>
  );
}
