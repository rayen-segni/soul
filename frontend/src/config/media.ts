import type { ProductImageAngle, ProductResponse } from "@/types/api";

/**
 * Editorial and product imagery mapping.
 *
 * Product images prefer backend-managed viewing angles and preserve the legacy
 * single-image URL while deployments finish applying the image migration.
 */
export const EDITORIAL_MEDIA = {
  hero: {
    src: "/images/hero-atmospheric.png",
    alt: "Monochromatic atmospheric silhouette with smoke and light, the Soul artistic identity",
  },
} as const;

export interface ProductMediaAsset {
  angle: ProductImageAngle;
  src: string;
  alt: string;
}

export const PRODUCT_IMAGE_ANGLE_LABELS: Record<ProductImageAngle, string> = {
  front: "Front",
  back: "Back",
  left: "Left",
  right: "Right",
  detail: "Detail / Close-up",
  additional: "Additional View",
};

export const PRODUCT_IMAGE_ANGLES: ProductImageAngle[] = [
  "front",
  "back",
  "left",
  "right",
  "detail",
  "additional",
];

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
    images?: ProductResponse["images"];
  },
): ProductMediaAsset {
  const frontImage =
    product.images?.find((image) => image.angle === "front")?.url ?? product.image_url;
  if (frontImage) {
    return {
      angle: "front",
      src: frontImage,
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
    angle: "front",
    src,
    alt: `${product.name} (${product.reference})`,
  };
}

export function getProductGallery(
  product: Pick<ProductResponse, "id" | "reference" | "name"> & {
    image_url?: string | null;
    images?: ProductResponse["images"];
  },
): ProductMediaAsset[] {
  const availableImages = (product.images ?? [])
    .filter((image) => Boolean(image.url))
    .slice()
    .sort(
      (a, b) =>
        PRODUCT_IMAGE_ANGLES.indexOf(a.angle) - PRODUCT_IMAGE_ANGLES.indexOf(b.angle),
    );
  if (availableImages.length > 0) {
    return availableImages.map((image) => ({
      angle: image.angle,
      src: image.url,
      alt: `${product.name} (${product.reference}) - ${PRODUCT_IMAGE_ANGLE_LABELS[image.angle]}`,
    }));
  }
  return [getProductImage(product)];
}
