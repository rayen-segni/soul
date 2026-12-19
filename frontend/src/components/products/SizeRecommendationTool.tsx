"use client";

import { useState } from "react";
import { Ruler } from "lucide-react";
import { inferSizingProfile, MEASUREMENT_BOUNDS } from "@/config/sizing";
import {
  recommendSize,
  type SizeRecommendationResult,
} from "@/lib/utils/size-recommendation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";

interface SizeRecommendationToolProps {
  productName: string;
  productReference: string;
  availableSizes: string[];
  onApplySize?: (size: string) => void;
}

export function SizeRecommendationTool({
  productName,
  productReference,
  availableSizes,
  onApplySize,
}: SizeRecommendationToolProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [result, setResult] = useState<SizeRecommendationResult | null>(null);

  const profile = inferSizingProfile({
    name: productName,
    reference: productReference,
  });

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedHeight = Number.parseFloat(height);
    const parsedWeight = Number.parseFloat(weight);

    const recommendation = recommendSize({
      heightCm: parsedHeight,
      weightKg: parsedWeight,
      availableSizes,
      profile,
    });
    setResult(recommendation);
  };

  const handleReset = () => {
    setResult(null);
  };

  return (
    <div className="border-t border-line pt-4">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="size-recommendation-panel"
        className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.1em] text-navy transition-colors hover:text-graphite cursor-pointer"
      >
        <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
        {isOpen ? "Hide size guide" : "Find my size"}
      </button>

      {isOpen && (
        <div
          id="size-recommendation-panel"
          className="mt-4 border border-line bg-stone-light/60 p-4"
        >
          {result ? (
            <div className="flex flex-col gap-3">
              {result.status === "ok" ? (
                <>
                  <p className="font-heading text-base font-medium text-navy">
                    Your suggested size: <span>{result.suggestedSize}</span>
                  </p>
                  <p className="text-xs leading-relaxed text-muted">{result.note}</p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {onApplySize && (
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
                      className="text-xs uppercase tracking-[0.08em] text-graphite underline underline-offset-4 hover:text-navy cursor-pointer"
                    >
                      Adjust measurements
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm text-graphite">{result.reason}</p>
                  <div>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="text-xs uppercase tracking-[0.08em] text-navy underline underline-offset-4 cursor-pointer"
                    >
                      Try different measurements
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <form onSubmit={handleCalculate} className="flex flex-col gap-4" noValidate>
              <p className="text-xs leading-relaxed text-muted">
                Enter your height and weight for a suggested size from this item&apos;s available
                range. Final fit depends on garment cut and personal preference.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Height (cm)"
                  name="height_cm"
                  type="number"
                  inputMode="numeric"
                  placeholder="175"
                  min={MEASUREMENT_BOUNDS.heightCm.min}
                  max={MEASUREMENT_BOUNDS.heightCm.max}
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  required
                />
                <Input
                  label="Weight (kg)"
                  name="weight_kg"
                  type="number"
                  inputMode="numeric"
                  placeholder="70"
                  min={MEASUREMENT_BOUNDS.weightKg.min}
                  max={MEASUREMENT_BOUNDS.weightKg.max}
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  required
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <Button type="submit" size="sm" variant="secondary">
                  Find my size
                </Button>
                <span className="text-[11px] uppercase tracking-[0.08em] text-mushroom">
                  {profile.label}
                </span>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
