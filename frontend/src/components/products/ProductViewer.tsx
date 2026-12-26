"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  PRODUCT_IMAGE_ANGLE_LABELS,
  type ProductMediaAsset,
} from "@/config/media";
import { cn } from "@/lib/utils/format";

interface ProductViewerProps {
  images: ProductMediaAsset[];
  productName: string;
  href?: string;
  compact?: boolean;
}

export function ProductViewer({
  images,
  productName,
  href,
  compact = false,
}: ProductViewerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const selectedIndex = activeIndex % images.length;
  const active = images[selectedIndex];
  const pointerStart = useRef<{ x: number; id: number } | null>(null);
  const dragged = useRef(false);
  const dragResetTimer = useRef<number | null>(null);
  const previousView = images[(selectedIndex - 1 + images.length) % images.length];
  const nextView = images[(selectedIndex + 1) % images.length];

  if (!active || !previousView || !nextView) return null;

  const changeIndex = (delta: number) => {
    setActiveIndex((selectedIndex + delta + images.length) % images.length);
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (
      images.length < 2 ||
      !event.isPrimary ||
      (event.pointerType === "mouse" && event.button !== 0) ||
      (event.target instanceof HTMLElement && event.target.closest("button"))
    ) {
      return;
    }
    pointerStart.current = { x: event.clientX, id: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointerStart.current || pointerStart.current.id !== event.pointerId) return;
    const distance = event.clientX - pointerStart.current.x;
    pointerStart.current = null;
    if (Math.abs(distance) < 40) return;

    dragged.current = true;
    if (dragResetTimer.current !== null) {
      window.clearTimeout(dragResetTimer.current);
    }
    dragResetTimer.current = window.setTimeout(() => {
      dragged.current = false;
    }, 400);
    changeIndex(distance < 0 ? 1 : -1);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    changeIndex(event.key === "ArrowRight" ? 1 : -1);
  };

  const image = (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={active.src}
        initial={{ opacity: 0.6 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0.6 }}
        transition={{ duration: 0.18 }}
        className="absolute inset-0"
      >
        <Image
          src={active.src}
          alt={`${productName} - ${PRODUCT_IMAGE_ANGLE_LABELS[active.angle]}`}
          fill
          unoptimized
          priority={!compact && selectedIndex === 0}
          sizes={
            compact
              ? "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              : "(max-width: 1024px) 100vw, 55vw"
          }
          draggable={false}
          className={cn(
            "select-none object-contain",
            compact ? "p-3 sm:p-5" : "p-5 sm:p-8",
          )}
        />
      </motion.div>
    </AnimatePresence>
  );

  return (
    <div className={cn("flex flex-col", compact ? "gap-2" : "gap-4")}>
      <div
        role="group"
        aria-label={`${productName} image viewer. Use left and right arrow keys to change view.`}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          pointerStart.current = null;
        }}
        className={cn(
          "group/viewer relative overflow-hidden bg-stone-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy",
          compact
            ? "aspect-[4/5] rounded-xl touch-pan-y"
            : "aspect-[4/5] rounded-md border border-line touch-pan-y",
        )}
      >
        {href ? (
          <Link
            href={href}
            aria-label={`View ${productName} details`}
            onClick={(event) => {
              if (dragged.current) {
                event.preventDefault();
                dragged.current = false;
                if (dragResetTimer.current !== null) {
                  window.clearTimeout(dragResetTimer.current);
                }
              }
            }}
            className="absolute inset-0 cursor-grab active:cursor-grabbing"
          >
            {image}
          </Link>
        ) : (
          <div className="absolute inset-0 cursor-grab active:cursor-grabbing">{image}</div>
        )}

        {images.length > 1 && (
          <>
            <button
              type="button"
              aria-label={`Show ${PRODUCT_IMAGE_ANGLE_LABELS[previousView.angle]} view`}
              onClick={() => changeIndex(-1)}
              className="absolute left-2 top-1/2 z-10 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-cloud/90 text-graphite shadow-sm transition-opacity hover:bg-cloud focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy sm:left-3"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={`Show ${PRODUCT_IMAGE_ANGLE_LABELS[nextView.angle]} view`}
              onClick={() => changeIndex(1)}
              className="absolute right-2 top-1/2 z-10 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-cloud/90 text-graphite shadow-sm transition-opacity hover:bg-cloud focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy sm:right-3"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
            {compact ? (
              <div
                className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-line bg-cloud/90 px-2.5 py-1.5"
                aria-label="Available views"
              >
                {images.map((view, index) => (
                  <button
                    key={view.angle}
                    type="button"
                    aria-label={`Show ${PRODUCT_IMAGE_ANGLE_LABELS[view.angle]} view`}
                    aria-pressed={index === selectedIndex}
                    onClick={() => setActiveIndex(index)}
                    className={cn(
                      "h-2 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy",
                      index === selectedIndex ? "w-4 bg-navy" : "w-2 bg-graphite/35 hover:bg-graphite/70",
                    )}
                  />
                ))}
              </div>
            ) : (
              <span className="absolute bottom-3 right-3 z-10 rounded-full border border-line bg-cloud/90 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.08em] text-graphite">
                {PRODUCT_IMAGE_ANGLE_LABELS[active.angle]}
              </span>
            )}
          </>
        )}
      </div>

      {!compact && images.length > 1 && (
        <div
          className="grid grid-cols-3 gap-2 sm:grid-cols-6"
          role="group"
          aria-label="Product viewing angles"
        >
          {images.map((view, index) => (
            <button
              key={view.angle}
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-label={`Show ${PRODUCT_IMAGE_ANGLE_LABELS[view.angle]} view`}
              aria-pressed={index === selectedIndex}
              className={cn(
                "group/thumb flex min-w-0 flex-col gap-1.5 rounded-sm border p-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy",
                index === selectedIndex
                  ? "border-navy bg-cloud"
                  : "border-line bg-cloud/50 hover:border-line-strong",
              )}
            >
              <span className="relative aspect-square w-full overflow-hidden rounded-xs bg-stone-light">
                <Image
                  src={view.src}
                  alt=""
                  fill
                  unoptimized
                  sizes="100px"
                  className="object-contain p-1"
                />
              </span>
              <span className="w-full truncate text-center text-[9px] font-medium uppercase tracking-[0.04em] text-muted">
                {PRODUCT_IMAGE_ANGLE_LABELS[view.angle]}
              </span>
            </button>
          ))}
        </div>
      )}
      {!compact && images.length > 1 && (
        <span className="sr-only" aria-live="polite">
          Showing {PRODUCT_IMAGE_ANGLE_LABELS[active.angle]} view,
          {` ${selectedIndex + 1} of ${images.length}`}
        </span>
      )}
    </div>
  );
}
