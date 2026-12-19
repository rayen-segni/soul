"use client";

import { useState } from "react";
import Image from "next/image";
import type { ProductMediaAsset } from "@/config/media";
import { cn } from "@/lib/utils/format";

export function ProductGallery({ images }: { images: ProductMediaAsset[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const active = images[activeIndex] ?? images[0];

  if (!active) return null;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-[4/5] w-full overflow-hidden border border-line bg-stone-light">
        <Image
          src={active.src}
          alt={active.alt}
          fill
          unoptimized
          priority
          sizes="(max-width: 1024px) 100vw, 55vw"
          className="object-cover"
        />
      </div>

      {images.length > 1 && (
        <div className="grid grid-cols-4 gap-3 sm:grid-cols-5">
          {images.map((image, idx) => (
            <button
              key={`${image.src}-${idx}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`View image ${idx + 1}`}
              aria-current={idx === activeIndex ? "true" : undefined}
              className={cn(
                "relative aspect-[4/5] overflow-hidden border bg-stone-light transition-colors cursor-pointer",
                idx === activeIndex ? "border-navy" : "border-line hover:border-line-strong",
              )}
            >
              <Image
                src={image.src}
                alt={image.alt}
                fill
                unoptimized
                sizes="120px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
