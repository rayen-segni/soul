"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils/format";
import { FieldWrapper } from "@/components/ui/Field";

interface CustomSelectProps {
  id?: string;
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onValueChange: (value: string) => void;
  className?: string;
  hint?: string;
  disabled?: boolean;
  tone?: "brand" | "neutral";
}

export function CustomSelect({
  id,
  label,
  value,
  options,
  onValueChange,
  className,
  hint,
  disabled = false,
  tone = "brand",
}: CustomSelectProps) {
  const fieldId = id ?? label.toLowerCase().replace(/\s+/g, "-");
  const selectedIndex = options.findIndex((option) => option.value === value);
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(Math.max(0, selectedIndex));
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const selectedOption = options[selectedIndex];

  useEffect(() => {
    if (!open) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!(event.target instanceof Node) || !containerRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [open]);

  const openAtSelected = () => {
    setActiveIndex(Math.max(0, selectedIndex));
    setOpen(true);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openAtSelected();
        return;
      }
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((current) => (current + direction + options.length) % options.length);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setActiveIndex(event.key === "Home" ? 0 : options.length - 1);
      setOpen(true);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open && options[activeIndex]) {
        onValueChange(options[activeIndex].value);
        setOpen(false);
      } else {
        openAtSelected();
      }
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <FieldWrapper label={label} htmlFor={fieldId} hint={hint}>
      <div ref={containerRef} className={cn("relative", className)}>
        <button
          ref={triggerRef}
          id={fieldId}
          type="button"
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={`${fieldId}-options`}
          aria-activedescendant={open ? `${fieldId}-option-${activeIndex}` : undefined}
          disabled={disabled || options.length === 0}
          onClick={() => (open ? setOpen(false) : openAtSelected())}
          onKeyDown={handleKeyDown}
          className="flex h-11 w-full items-center justify-between gap-3 rounded-xs border border-line-strong bg-cloud px-3.5 text-left text-sm text-graphite transition-colors hover:border-navy focus-visible:border-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/20 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span>{selectedOption?.label ?? "Choose an option"}</span>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-muted transition-transform duration-200",
              open && "rotate-180",
            )}
            aria-hidden="true"
          />
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              id={`${fieldId}-options`}
              role="listbox"
              aria-label={label}
              initial={{ opacity: 0, y: -4, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.99 }}
              transition={{ duration: reduceMotion ? 0 : 0.14 }}
              className="absolute inset-x-0 top-full z-50 mt-2 max-h-64 overflow-y-auto rounded-md border border-line bg-cloud p-1.5 shadow-[0_12px_30px_rgba(38,55,70,0.14)]"
            >
              {options.map((option, index) => {
                const selected = option.value === value;
                const active = index === activeIndex;
                return (
                  <button
                    key={option.value}
                    id={`${fieldId}-option-${index}`}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    tabIndex={-1}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => {
                      onValueChange(option.value);
                      setOpen(false);
                      triggerRef.current?.focus();
                    }}
                    className={cn(
                      "flex w-full items-center justify-between rounded-sm px-3 py-2.5 text-left text-sm transition-colors",
                      active && "bg-stone-light",
                      selected
                        ? cn("font-medium", tone === "brand" ? "text-navy" : "text-graphite")
                        : "text-graphite",
                    )}
                  >
                    {option.label}
                    {selected && <Check className="h-4 w-4" aria-hidden="true" />}
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </FieldWrapper>
  );
}
