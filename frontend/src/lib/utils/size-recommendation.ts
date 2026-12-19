import {
  DEFAULT_SIZE_ORDER,
  MEASUREMENT_BOUNDS,
  SIZING_PROFILES,
  type GarmentFit,
  type SizingProfileConfig,
  type StandardSize,
} from "@/config/sizing";

export interface SizeRecommendationInput {
  heightCm: number;
  weightKg: number;
  availableSizes: string[];
  profile?: SizingProfileConfig;
  fitOverride?: GarmentFit;
}

export type SizeRecommendationResult =
  | {
      status: "ok";
      suggestedSize: string;
      standardSize: StandardSize;
      note: string;
      exactMatch: boolean;
      profileId: string;
    }
  | {
      status: "invalid";
      reason: string;
    }
  | {
      status: "unavailable";
      reason: string;
    };

function normalizeSizeToken(size: string): StandardSize | null {
  const token = size.trim().toUpperCase();
  if (DEFAULT_SIZE_ORDER.includes(token as StandardSize)) {
    return token as StandardSize;
  }
  return null;
}

function getFitOffset(fit: GarmentFit | undefined, fallbackOffset: number): number {
  if (!fit) return fallbackOffset;
  if (fit === "slim") return 1;
  if (fit === "oversized") return -1;
  return 0;
}

function scoreRangeMidpointDistance(
  value: number,
  min: number,
  max: number,
): number {
  const midpoint = (min + max) / 2;
  const halfSpan = Math.max((max - min) / 2, 1);
  return Math.abs(value - midpoint) / halfSpan;
}

/**
 * Compute an estimated standard size (XS–XL) from height and weight against a
 * configurable `SizingProfileConfig`, constrained strictly to the product's
 * currently available sizes.
 */
export function recommendSize(
  input: SizeRecommendationInput,
): SizeRecommendationResult {
  const { heightCm, weightKg, availableSizes } = input;
  const profile = input.profile ?? SIZING_PROFILES.default;

  if (!Number.isFinite(heightCm) || !Number.isFinite(weightKg)) {
    return {
      status: "invalid",
      reason: "Enter numeric values for both height (cm) and weight (kg).",
    };
  }

  if (
    heightCm < MEASUREMENT_BOUNDS.heightCm.min ||
    heightCm > MEASUREMENT_BOUNDS.heightCm.max
  ) {
    return {
      status: "invalid",
      reason: `Height must be between ${MEASUREMENT_BOUNDS.heightCm.min} and ${MEASUREMENT_BOUNDS.heightCm.max} cm.`,
    };
  }

  if (
    weightKg < MEASUREMENT_BOUNDS.weightKg.min ||
    weightKg > MEASUREMENT_BOUNDS.weightKg.max
  ) {
    return {
      status: "invalid",
      reason: `Weight must be between ${MEASUREMENT_BOUNDS.weightKg.min} and ${MEASUREMENT_BOUNDS.weightKg.max} kg.`,
    };
  }

  // Map available product sizes (preserving the product's original casing)
  const availableStandardMap = new Map<StandardSize, string>();
  for (const rawSize of availableSizes) {
    const normalized = normalizeSizeToken(rawSize);
    if (normalized && !availableStandardMap.has(normalized)) {
      availableStandardMap.set(normalized, rawSize);
    }
  }

  if (availableStandardMap.size === 0) {
    return {
      status: "unavailable",
      reason:
        "This item uses non-standard or one-size labeling, so a height/weight estimate cannot be generated.",
    };
  }

  // Score height and weight independently against profile ranges
  const findBestIndex = (metric: "heightCm" | "weightKg", value: number): number => {
    let bestIdx = 0;
    let bestScore = Number.POSITIVE_INFINITY;
    for (let i = 0; i < profile.ranges.length; i++) {
      const range = profile.ranges[i];
      if (!range) continue;
      const bounds = range[metric];
      const distance = scoreRangeMidpointDistance(value, bounds.min, bounds.max);
      if (distance < bestScore) {
        bestScore = distance;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  const heightIdx = findBestIndex("heightCm", heightCm);
  const weightIdx = findBestIndex("weightKg", weightKg);

  // If height and weight diverge by 3+ size brackets, avoid giving a misleading estimate
  if (Math.abs(heightIdx - weightIdx) >= 3) {
    return {
      status: "unavailable",
      reason:
        "Your height and weight span different size brackets. A reliable estimate cannot be generated without chest or waist measurements.",
    };
  }

  // Weight slightly governs garment drape/width while height informs length
  const combinedRawIdx = Math.round(heightIdx * 0.4 + weightIdx * 0.6);
  const offset = getFitOffset(input.fitOverride, profile.fitIndexOffset);
  const targetIdx = Math.min(
    profile.ranges.length - 1,
    Math.max(0, combinedRawIdx + offset),
  );

  const idealRange = profile.ranges[targetIdx];
  if (!idealRange) {
    return {
      status: "unavailable",
      reason: "Sizing profile configuration is incomplete.",
    };
  }

  // If the ideal size is available on this product, return it directly
  const exactProductLabel = availableStandardMap.get(idealRange.size);
  if (exactProductLabel) {
    return {
      status: "ok",
      suggestedSize: exactProductLabel,
      standardSize: idealRange.size,
      exactMatch: true,
      profileId: profile.id,
      note: "This is an estimate based on height and weight. Garment fit and individual proportions may affect the best choice.",
    };
  }

  // Otherwise pick the closest available standard size (preferring slightly larger on ties)
  let closestStandard: StandardSize | null = null;
  let closestDistance = Number.POSITIVE_INFINITY;

  for (const candidate of availableStandardMap.keys()) {
    const candidateIdx = profile.ranges.findIndex((r) => r.size === candidate);
    if (candidateIdx === -1) continue;
    const distance = Math.abs(candidateIdx - targetIdx);
    const isBetterTie =
      distance === closestDistance &&
      closestStandard !== null &&
      candidateIdx > profile.ranges.findIndex((r) => r.size === closestStandard);

    if (distance < closestDistance || isBetterTie) {
      closestDistance = distance;
      closestStandard = candidate;
    }
  }

  if (!closestStandard) {
    return {
      status: "unavailable",
      reason: "No matching standard size is currently available for this product.",
    };
  }

  const fallbackLabel = availableStandardMap.get(closestStandard)!;
  return {
    status: "ok",
    suggestedSize: fallbackLabel,
    standardSize: closestStandard,
    exactMatch: false,
    profileId: profile.id,
    note: `${idealRange.size} is not listed for this item. ${fallbackLabel} is the closest available estimate — fit and proportions may affect comfort.`,
  };
}
