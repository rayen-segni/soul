"use client";

import { CustomSelect } from "@/components/ui/CustomSelect";
import type { ProductOrderType } from "@/types/api";

const options: Array<{ value: ProductOrderType; label: string }> = [
  { value: "PRE_ORDER", label: "Pre-Order" },
  { value: "WAITLIST", label: "Waitlist" },
  { value: "ORDER", label: "Order" },
];

interface ProductOrderTypeSelectProps {
  value: ProductOrderType;
  onValueChange: (value: ProductOrderType) => void;
  id?: string;
  className?: string;
  disabled?: boolean;
}

function isProductOrderType(value: string): value is ProductOrderType {
  return options.some((option) => option.value === value);
}

export function ProductOrderTypeSelect({
  value,
  onValueChange,
  id,
  className,
  disabled,
}: ProductOrderTypeSelectProps) {
  return (
    <CustomSelect
      id={id}
      label="Order type"
      value={value}
      options={options}
      tone="neutral"
      className={className}
      disabled={disabled}
      onValueChange={(selectedValue) => {
        if (isProductOrderType(selectedValue)) onValueChange(selectedValue);
      }}
    />
  );
}
