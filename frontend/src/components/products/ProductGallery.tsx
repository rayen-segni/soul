"use client";

import type { ProductMediaAsset } from "@/config/media";
import { ProductViewer } from "@/components/products/ProductViewer";

export function ProductGallery({
  images,
  productName,
}: {
  images: ProductMediaAsset[];
  productName: string;
}) {
  return <ProductViewer images={images} productName={productName} />;
}
