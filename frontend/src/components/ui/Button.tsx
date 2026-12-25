"use client";

import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils/format";

export type ButtonVariant = "primary" | "secondary" | "outline-light" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-navy text-cloud hover:bg-navy-hover border border-navy disabled:bg-navy/50 disabled:border-navy/50",
  secondary:
    "bg-cloud text-graphite hover:bg-stone-light border border-line-strong disabled:opacity-50",
  "outline-light":
    "bg-transparent text-cloud border border-cloud/40 hover:border-cloud hover:bg-cloud/10 disabled:opacity-50",
  ghost:
    "bg-transparent text-graphite hover:bg-stone-light border border-transparent disabled:opacity-50",
  danger:
    "bg-danger text-cloud border border-danger hover:bg-danger/90 disabled:opacity-50",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "px-3.5 py-2 text-xs tracking-[0.06em] uppercase font-medium",
  md: "px-5 py-2.5 text-sm tracking-[0.04em] font-medium",
  lg: "px-7 py-3.5 text-sm tracking-[0.06em] uppercase font-medium",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "primary",
    size = "md",
    loading = false,
    fullWidth = false,
    disabled,
    className,
    children,
    type = "button",
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        "group inline-flex items-center justify-center gap-2 rounded-xs transition-all duration-200 ease-out active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/25 cursor-pointer disabled:cursor-not-allowed disabled:active:scale-100 disabled:opacity-55 whitespace-nowrap",
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && "w-full",
        className,
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
});
