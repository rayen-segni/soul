"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, ChevronDown, Minus, Plus, Ruler } from "lucide-react";
import { inferSizingProfile, MEASUREMENT_BOUNDS } from "@/config/sizing";
import {
  recommendSize,
  type SizeRecommendationResult,
} from "@/lib/utils/size-recommendation";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils/format";

interface SizeRecommendationToolProps {
  productName: string;
  productReference: string;
  availableSizes: string[];
  onApplySize?: (size: string) => void;
}

interface MeasurementControlProps {
  id: string;
  label: string;
  value: number | null;
  unit: string;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

function MeasurementControl({
  id,
  label,
  value,
  unit,
  min,
  max,
  onChange,
}: MeasurementControlProps) {
  const sliderValue = value ?? min;

  const adjustValue = (delta: number) => {
    onChange(Math.min(max, Math.max(min, sliderValue + delta)));
  };

  return (
    <div className="rounded-sm border border-line bg-cloud p-4">
      <div className="flex items-center justify-between gap-3">
        <label
          htmlFor={id}
          className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted"
        >
          {label}
        </label>
        <output
          htmlFor={id}
          className="min-w-20 text-right font-heading text-xl font-medium tabular-nums text-graphite"
        >
          {value === null ? (
            <span className="text-sm text-muted">Set value</span>
          ) : (
            <>
              {value}
              <span className="ml-1 text-xs font-normal text-muted">{unit}</span>
            </>
          )}
        </output>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => adjustValue(-1)}
          disabled={value === null || value <= min}
          aria-label={`Decrease ${label.toLowerCase()}`}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xs border border-line text-graphite transition-colors hover:bg-stone-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-graphite/30 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={1}
          value={sliderValue}
          aria-valuetext={value === null ? `Set ${label.toLowerCase()}` : `${value} ${unit}`}
          onChange={(event) => onChange(Number(event.currentTarget.value))}
          className="size-measurement-range min-w-0 flex-1 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-graphite/30 focus-visible:ring-offset-2"
        />
        <button
          type="button"
          onClick={() => adjustValue(1)}
          disabled={value !== null && value >= max}
          aria-label={`Increase ${label.toLowerCase()}`}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xs border border-line text-graphite transition-colors hover:bg-stone-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-graphite/30 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div
        className="mt-1 flex justify-between text-[10px] tabular-nums text-muted"
        aria-hidden="true"
      >
        <span>{min} {unit}</span>
        <span>{max} {unit}</span>
      </div>
    </div>
  );
}

export function SizeRecommendationTool({
  productName,
  productReference,
  availableSizes,
  onApplySize,
}: SizeRecommendationToolProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [height, setHeight] = useState<number | null>(null);
  const [weight, setWeight] = useState<number | null>(null);
  const [result, setResult] = useState<SizeRecommendationResult | null>(null);
  const reduceMotion = useReducedMotion();

  const profile = inferSizingProfile({
    name: productName,
    reference: productReference,
  });

  const handleCalculate = (event: React.FormEvent) => {
    event.preventDefault();
    if (height === null || weight === null) return;

    setResult(
      recommendSize({
        heightCm: height,
        weightKg: weight,
        availableSizes,
        profile,
      }),
    );
  };

  const handleReset = () => setResult(null);

  const handleMeasurementChange = (
    setMeasurement: (value: number) => void,
    value: number,
  ) => {
    setMeasurement(value);
    setResult(null);
  };

  return (
    <div className="border-t border-line pt-4">
      <button
        type="button"
        onClick={() => setIsOpen((previous) => !previous)}
        aria-expanded={isOpen}
        aria-controls="size-recommendation-panel"
        className="flex w-full items-center justify-between gap-3 text-left text-xs font-semibold uppercase tracking-[0.1em] text-graphite transition-colors hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-graphite/30 cursor-pointer"
      >
        <span className="inline-flex items-center gap-2">
          <Ruler className="h-4 w-4" aria-hidden="true" />
          {isOpen ? "Close size guide" : "Find my size"}
        </span>
        <ChevronDown
          className={cn("h-4 w-4 transition-transform duration-200", isOpen && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            id="size-recommendation-panel"
            initial={{ opacity: 0, height: 0, y: reduceMotion ? 0 : -4 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0, y: reduceMotion ? 0 : -4 }}
            transition={{ duration: reduceMotion ? 0 : 0.2 }}
            className="overflow-hidden"
          >
            <div className="mt-4 rounded-md border border-line bg-stone-light/60 p-4 sm:p-5">
              {result ? (
                <div className="rounded-sm border border-line bg-cloud p-4">
                  {result.status === "ok" ? (
                    <>
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xs bg-stone-light text-graphite">
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                            Recommended size
                          </p>
                          <p className="mt-0.5 font-heading text-xl font-medium text-graphite">
                            {result.suggestedSize}
                          </p>
                        </div>
                      </div>
                      <p className="mt-3 text-xs leading-relaxed text-muted">{result.note}</p>
                    </>
                  ) : (
                    <p role="alert" className="text-sm leading-relaxed text-graphite">
                      {result.reason}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
                    {result.status === "ok" && onApplySize && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => onApplySize(result.suggestedSize)}
                      >
                        Select {result.suggestedSize}
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={handleReset}
                      className="text-xs font-medium uppercase tracking-[0.08em] text-graphite underline underline-offset-4 transition-colors hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-graphite/30 cursor-pointer"
                    >
                      Adjust measurements
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleCalculate} className="flex flex-col gap-4" noValidate>
                  <div>
                    <p className="text-sm font-medium text-graphite">
                      Start with your measurements
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      Move each slider or use the plus and minus controls. This is an estimate;
                      garment cut and personal fit preference can affect sizing.
                    </p>
                  </div>

                  <div className="grid gap-3">
                    <MeasurementControl
                      id="size-guide-height"
                      label="Height"
                      value={height}
                      unit="cm"
                      min={MEASUREMENT_BOUNDS.heightCm.min}
                      max={MEASUREMENT_BOUNDS.heightCm.max}
                      onChange={(value) => handleMeasurementChange(setHeight, value)}
                    />
                    <MeasurementControl
                      id="size-guide-weight"
                      label="Weight"
                      value={weight}
                      unit="kg"
                      min={MEASUREMENT_BOUNDS.weightKg.min}
                      max={MEASUREMENT_BOUNDS.weightKg.max}
                      onChange={(value) => handleMeasurementChange(setWeight, value)}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                    <span className="rounded-full border border-line bg-cloud px-3 py-1 text-[10px] font-medium uppercase tracking-[0.08em] text-muted">
                      {profile.label}
                    </span>
                    <Button
                      type="submit"
                      size="sm"
                      variant="primary"
                      disabled={height === null || weight === null}
                    >
                      Find my size
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
