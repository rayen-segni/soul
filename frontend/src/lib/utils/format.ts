import { siteConfig } from "@/config/site";

export function formatPrice(amount: string | number): string {
  const numeric = typeof amount === "string" ? Number.parseFloat(amount) : amount;
  if (!Number.isFinite(numeric)) {
    return `${amount} ${siteConfig.currencyLabel}`;
  }
  return `${numeric.toFixed(2)} ${siteConfig.currencyLabel}`;
}

export function formatDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

/**
 * Map common color names to subtle neutral/apparel swatch values.
 * Returns null if no visual swatch mapping is defined (UI falls back to text).
 */
const COLOR_SWATCH_MAP: Record<string, string> = {
  black: "#1f2124",
  graphite: "#343638",
  charcoal: "#3e4145",
  navy: "#263746",
  "deep navy": "#263746",
  slate: "#5c6d7a",
  "dusty blue": "#8999a5",
  blue: "#435d75",
  indigo: "#2f3d56",
  stone: "#d6d2ca",
  sand: "#cfc5b4",
  beige: "#cfc5b4",
  mushroom: "#a69d91",
  taupe: "#9b9185",
  olive: "#5d624d",
  white: "#f5f4f0",
  "cloud white": "#f5f4f0",
  cream: "#ebe6da",
  grey: "#8a8d91",
  gray: "#8a8d91",
  brown: "#625043",
};

export function getColorSwatchHex(colorName: string): string | null {
  return COLOR_SWATCH_MAP[colorName.trim().toLowerCase()] ?? null;
}
