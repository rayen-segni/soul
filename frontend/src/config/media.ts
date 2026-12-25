import type { ProductResponse } from "@/types/api";

/**
 * Editorial and product imagery mapping.
 *
 * The backend `products` table does not yet store image URLs. This module
 * centralizes local photography assets so they can be replaced cleanly with
 * backend-hosted URLs once media storage is added to the API.
 */
export const EDITORIAL_MEDIA = {
  hero: {
    src: "/images/hero-editorial.svg",
    alt: "Structured deep navy urban jacket against warm raw concrete architecture",
  },
  brand: {
    src: "/images/brand-editorial.svg",
    alt: "Urban Concrete palette study featuring deep navy, stone, dusty blue, and mushroom",
  },
} as const;

export interface ProductMediaAsset {
  src: string;
  alt: string;
}

const REFERENCE_MEDIA_MAP: Array<{ match: RegExp; src: string }> = [
  { match: /jkt|jacket|coat|overshirt|shell/i, src: "/images/product-jacket.svg" },
  { match: /hd|hoodie|sweat|fleece|pullover|crew/i, src: "/images/product-hoodie.svg" },
  { match: /pnt|denim|jean|trouser|pant|cargo/i, src: "/images/product-denim.svg" },
  { match: /tee|shirt|top|t-shirt/i, src: "/images/product-tee.svg" },
];

const FALLBACK_CATALOG_IMAGES = [
  "/images/product-jacket.svg",
  "/images/product-hoodie.svg",
  "/images/product-denim.svg",
  "/images/product-tee.svg",
] as const;

function pickImageIndex(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash % FALLBACK_CATALOG_IMAGES.length;
}

export function getProductImage(
  product: Pick<ProductResponse, "id" | "reference" | "name"> & {
    image_url?: string | null;
  },
): ProductMediaAsset {
  if (product.image_url) {
    return {
      src: product.image_url,
      alt: `${product.name} (${product.reference})`,
    };
  }

  const combined = `${product.reference} ${product.name}`;
  const matched = REFERENCE_MEDIA_MAP.find((entry) => entry.match.test(combined));
  const src =
    matched?.src ??
    FALLBACK_CATALOG_IMAGES[pickImageIndex(product.reference || product.id)] ??
    "/images/product-jacket.svg";

  return {
    src,
    alt: `${product.name} (${product.reference})`,
  };
}

export function getProductGallery(
  product: Pick<ProductResponse, "id" | "reference" | "name"> & {
    image_url?: string | null;
  },
): ProductMediaAsset[] {
  const primary = getProductImage(product);
  return [
    primary,
    {
      src: EDITORIAL_MEDIA.brand.src,
      alt: `${product.name} editorial fabric and proportion view`,
    },
  ];
}
