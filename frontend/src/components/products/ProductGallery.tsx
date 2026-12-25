"use client";

import { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import type { ProductMediaAsset } from "@/config/media";
import { LUXURY_EASE } from "@/components/ui/MotionPrimitives";
import { cn } from "@/lib/utils/format";

export function ProductGallery({ images }: { images: ProductMediaAsset[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const active = images[activeIndex] ?? images[0];

  if (!active) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.72, ease: LUXURY_EASE }}
      className="flex flex-col gap-4"
    >
      <div className="group relative aspect-[4/5] w-full overflow-hidden rounded-md border border-line bg-stone-light">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${active.src}-${activeIndex}`}
            initial={{ opacity: 0.4, scale: 1.015 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0.4 }}
            transition={{ duration: 0.42, ease: LUXURY_EASE }}
            className="relative h-full w-full"
          >
            <Image
              src={active.src}
              alt={active.alt}
              fill
              unoptimized
              priority
              sizes="(max-width: 1024px) 100vw, 55vw"
              className="object-cover transition-transform duration-700 group-hover:scale-[1.015]"
            />
          </motion.div>
        </AnimatePresence>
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
                "relative aspect-[4/5] overflow-hidden rounded-sm border bg-stone-light transition-all duration-200 cursor-pointer",
                idx === activeIndex
                  ? "border-navy opacity-100"
                  : "border-line opacity-75 hover:border-line-strong hover:opacity-100",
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
    </motion.div>
  );
}
