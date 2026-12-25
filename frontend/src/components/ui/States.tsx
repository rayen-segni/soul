import { AlertCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils/format";
import type { OrderStatus } from "@/types/api";

export function LoadingState({
  label = "Loading...",
  className,
  tone = "brand",
}: {
  label?: string;
  className?: string;
  tone?: "brand" | "neutral";
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex min-h-[180px] flex-col items-center justify-center gap-3 border border-line bg-cloud p-8 text-center text-sm text-muted",
        className,
      )}
    >
      <Loader2
        className={cn("h-5 w-5 animate-spin", tone === "brand" ? "text-navy" : "text-graphite")}
        aria-hidden="true"
      />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  className,
  tone = "brand",
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  tone?: "brand" | "neutral";
}) {
  return (
    <div
      className={cn(
        "flex min-h-[200px] flex-col items-center justify-center gap-3 border border-line bg-cloud p-10 text-center",
        className,
      )}
    >
      <h3
        className={cn(
          "font-heading text-lg font-medium",
          tone === "brand" ? "text-navy" : "text-graphite",
        )}
      >
        {title}
      </h3>
      {description && <p className="max-w-md text-sm text-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load content",
  description,
  action,
  className,
}: {
  title?: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-start gap-2 border border-danger/30 bg-danger-bg p-5 text-danger",
        className,
      )}
    >
      <div className="flex items-center gap-2 font-heading text-sm font-semibold uppercase tracking-[0.06em]">
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{title}</span>
      </div>
      <p className="text-sm text-graphite">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function InlineAlert({
  tone,
  children,
  className,
}: {
  tone: "error" | "success" | "info";
  children: React.ReactNode;
  className?: string;
}) {
  const styles = {
    error: "border-danger/30 bg-danger-bg text-danger",
    success: "border-success/30 bg-success-bg text-success",
    info: "border-line bg-stone-light text-navy",
  }[tone];

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("border px-4 py-3 text-sm", styles, className)}
    >
      {children}
    </div>
  );
}

const ORDER_STATUS_STYLE: Record<OrderStatus, string> = {
  PENDING: "border-warning/30 bg-warning-bg text-warning",
  CONFIRMED: "border-line bg-stone-light text-navy",
  COMPLETED: "border-success/30 bg-success-bg text-success",
  CANCELLED: "border-danger/30 bg-danger-bg text-danger",
};

const NEUTRAL_ORDER_STATUS_STYLE: Record<OrderStatus, string> = {
  PENDING: "border-warning/25 bg-warning-bg text-warning",
  CONFIRMED: "border-line bg-stone-light text-graphite",
  COMPLETED: "border-success/25 bg-success-bg text-success",
  CANCELLED: "border-danger/25 bg-danger-bg text-danger",
};

const NEUTRAL_ORDER_STATUS_DOT: Record<OrderStatus, string> = {
  PENDING: "bg-warning",
  CONFIRMED: "bg-graphite",
  COMPLETED: "bg-success",
  CANCELLED: "bg-danger",
};

export function OrderStatusBadge({
  status,
  tone = "brand",
}: {
  status: OrderStatus;
  tone?: "brand" | "neutral";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center border",
        tone === "neutral"
          ? "gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-[0.08em]"
          : "px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.08em]",
        tone === "neutral"
          ? NEUTRAL_ORDER_STATUS_STYLE[status]
          : ORDER_STATUS_STYLE[status],
      )}
    >
      {tone === "neutral" && (
        <span
          aria-hidden="true"
          className={cn("h-1.5 w-1.5 rounded-full", NEUTRAL_ORDER_STATUS_DOT[status])}
        />
      )}
      {tone === "neutral"
        ? status.charAt(0) + status.slice(1).toLowerCase()
        : status}
    </span>
  );
}
