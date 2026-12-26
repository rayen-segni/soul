"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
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
  const pointerStart = useRef<{ x: number; y: number; id: number } | null>(null);
  const suppressClick = useRef(false);
  const clickResetTimer = useRef<number | null>(null);
  const verticalStep = Math.max(1, Math.ceil(images.length / 4));

  if (!active) return null;

  const changeIndex = (delta: number) => {
    setActiveIndex((current) => (current + delta + images.length) % images.length);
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
    pointerStart.current = {
      x: event.clientX,
      y: event.clientY,
      id: event.pointerId,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointerStart.current || pointerStart.current.id !== event.pointerId) return;
    const deltaX = event.clientX - pointerStart.current.x;
    const deltaY = event.clientY - pointerStart.current.y;
    pointerStart.current = null;
    if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < 40) return;

    suppressClick.current = true;
    if (clickResetTimer.current !== null) {
      window.clearTimeout(clickResetTimer.current);
    }
    clickResetTimer.current = window.setTimeout(() => {
      suppressClick.current = false;
      clickResetTimer.current = null;
    }, 0);

    if (Math.abs(deltaX) >= Math.abs(deltaY)) {
      changeIndex(deltaX < 0 ? 1 : -1);
    } else {
      changeIndex(deltaY < 0 ? verticalStep : -verticalStep);
    }
  };

  const handleClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!suppressClick.current) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick.current = false;
    if (clickResetTimer.current !== null) {
      window.clearTimeout(clickResetTimer.current);
      clickResetTimer.current = null;
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const deltaByKey: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: verticalStep,
      ArrowDown: -verticalStep,
    };
    const delta = deltaByKey[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    changeIndex(delta);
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
        aria-label={`${productName} image viewer. Use the arrow keys or orbit controls to cycle available images.`}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onClickCapture={handleClickCapture}
        onDragStart={(event) => event.preventDefault()}
        onPointerCancel={() => {
          pointerStart.current = null;
        }}
        className={cn(
          "group/viewer relative overflow-hidden bg-stone-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy",
          compact
            ? "aspect-[4/5] rounded-xl"
            : "aspect-[4/5] rounded-md border border-line",
          images.length > 1 ? "touch-none" : "touch-pan-y",
        )}
      >
        {href ? (
          <Link
            href={href}
            aria-label={`View ${productName} details`}
            draggable={false}
            className="absolute inset-0 cursor-grab active:cursor-grabbing"
          >
            {image}
          </Link>
        ) : (
          <div className="absolute inset-0 cursor-grab active:cursor-grabbing">{image}</div>
        )}

        {images.length > 1 && (
          <>
            <div
              role="group"
              aria-label="Orbit-style image controls"
              className={cn(
                "absolute bottom-3 right-3 z-20 grid aspect-square grid-cols-3 grid-rows-3 place-items-center rounded-full border border-line bg-cloud/85 text-graphite shadow-sm backdrop-blur-sm",
                compact ? "w-12" : "w-16",
              )}
            >
              <button
                type="button"
                aria-label="Cycle forward through available views"
                onClick={() => changeIndex(verticalStep)}
                className="col-start-2 row-start-1 inline-flex h-full w-full items-center justify-center rounded-t-full hover:bg-cloud focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy"
              >
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Show previous available view"
                onClick={() => changeIndex(-1)}
                className="col-start-1 row-start-2 inline-flex h-full w-full items-center justify-center rounded-l-full hover:bg-cloud focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span
                aria-hidden="true"
                className="col-start-2 row-start-2 h-1.5 w-1.5 rounded-full bg-graphite/40"
              />
              <button
                type="button"
                aria-label="Show next available view"
                onClick={() => changeIndex(1)}
                className="col-start-3 row-start-2 inline-flex h-full w-full items-center justify-center rounded-r-full hover:bg-cloud focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Cycle backward through available views"
                onClick={() => changeIndex(-verticalStep)}
                className="col-start-2 row-start-3 inline-flex h-full w-full items-center justify-center rounded-b-full hover:bg-cloud focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy"
              >
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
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
              <span className="absolute bottom-3 left-3 z-10 rounded-full border border-line bg-cloud/90 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.08em] text-graphite">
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
