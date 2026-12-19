/**
 * Configurable sizing matrix for the Size Recommendation Tool.
 *
 * Replace or extend these entries with brand-specific garment measurement charts
 * (chest, waist, shoulder, length, and category fit profiles) without altering
 * UI components.
 */

export type StandardSize = "XS" | "S" | "M" | "L" | "XL";

export type GarmentFit = "oversized" | "regular" | "slim";

export type GarmentCategory = "outerwear" | "tops" | "bottoms" | "default";

export interface SizeMeasurementRange {
  size: StandardSize;
  /** Approximate height bounds in centimeters */
  heightCm: { min: number; max: number };
  /** Approximate weight bounds in kilograms */
  weightKg: { min: number; max: number };
  /** Optional chest/waist bands reserved for future chart upgrades */
  chestCm?: { min: number; max: number };
  waistCm?: { min: number; max: number };
}

export interface SizingProfileConfig {
  id: string;
  label: string;
  fit: GarmentFit;
  category: GarmentCategory;
  /** Offset applied to the computed size index (-1 sizes down, +1 sizes up) */
  fitIndexOffset: number;
  ranges: SizeMeasurementRange[];
}

export const MEASUREMENT_BOUNDS = {
  heightCm: { min: 140, max: 215 },
  weightKg: { min: 35, max: 160 },
} as const;

export const DEFAULT_SIZE_ORDER: readonly StandardSize[] = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
];

/**
 * Initial provisional baseline ranges. Marked explicitly as estimates in the UI
 * and designed to be swapped out once official garment spec sheets are finalized.
 */
const BASE_RANGES: SizeMeasurementRange[] = [
  { size: "XS", heightCm: { min: 140, max: 164 }, weightKg: { min: 35, max: 54 } },
  { size: "S", heightCm: { min: 160, max: 172 }, weightKg: { min: 52, max: 64 } },
  { size: "M", heightCm: { min: 168, max: 180 }, weightKg: { min: 62, max: 76 } },
  { size: "L", heightCm: { min: 176, max: 188 }, weightKg: { min: 74, max: 89 } },
  { size: "XL", heightCm: { min: 182, max: 215 }, weightKg: { min: 86, max: 160 } },
];

export const SIZING_PROFILES: Record<GarmentCategory, SizingProfileConfig> = {
  default: {
    id: "default-regular",
    label: "Regular estimate",
    fit: "regular",
    category: "default",
    fitIndexOffset: 0,
    ranges: BASE_RANGES,
  },
  outerwear: {
    id: "outerwear-relaxed",
    label: "Outerwear layering estimate",
    fit: "oversized",
    category: "outerwear",
    fitIndexOffset: 0,
    ranges: BASE_RANGES,
  },
  tops: {
    id: "tops-regular",
    label: "Tops estimate",
    fit: "regular",
    category: "tops",
    fitIndexOffset: 0,
    ranges: BASE_RANGES,
  },
  bottoms: {
    id: "bottoms-regular",
    label: "Bottoms estimate",
    fit: "regular",
    category: "bottoms",
    fitIndexOffset: 0,
    ranges: BASE_RANGES,
  },
};

export function inferSizingProfile(product: {
  name?: string;
  reference?: string;
}): SizingProfileConfig {
  const text = `${product.reference ?? ""} ${product.name ?? ""}`.toLowerCase();
  if (/(jacket|coat|overshirt|shell|jkt)/.test(text)) {
    return SIZING_PROFILES.outerwear;
  }
  if (/(denim|jean|trouser|pant|cargo|pnt)/.test(text)) {
    return SIZING_PROFILES.bottoms;
  }
  if (/(hoodie|tee|shirt|crew|fleece|sweat|hd)/.test(text)) {
    return SIZING_PROFILES.tops;
  }
  return SIZING_PROFILES.default;
}
