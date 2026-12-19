import { cn, formatPrice } from "@/lib/utils/format";

export function PriceDisplay({
  amount,
  className,
}: {
  amount: string | number;
  className?: string;
}) {
  return (
    <span className={cn("tabular-nums font-medium text-navy", className)}>
      {formatPrice(amount)}
    </span>
  );
}
