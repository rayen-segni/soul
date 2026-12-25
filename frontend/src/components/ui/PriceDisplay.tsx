import { cn, formatPrice } from "@/lib/utils/format";

export function PriceDisplay({
  amount,
  className,
  tone = "brand",
}: {
  amount: string | number;
  className?: string;
  tone?: "brand" | "neutral";
}) {
  return (
    <span
      className={cn(
        "tabular-nums font-medium",
        tone === "brand" ? "text-navy" : "text-graphite",
        className,
      )}
    >
      {formatPrice(amount)}
    </span>
  );
}
