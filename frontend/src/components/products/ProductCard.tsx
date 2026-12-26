"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BellPlus, Check, Heart, Shirt } from "lucide-react";
import { getProductImage } from "@/config/media";
import { siteConfig } from "@/config/site";
import { WaitlistSignupModal } from "@/components/orders/WaitlistSignupModal";
import { PriceDisplay } from "@/components/ui/PriceDisplay";
import { formatDate } from "@/lib/utils/format";
import type { ProductResponse } from "@/types/api";

export function ProductCard({ product }: { product: ProductResponse }) {
  const image = getProductImage(product);
  const isWaitlist = product.order_type === "WAITLIST";
  const canInspect = !isWaitlist || product.is_customizable;
  const available = product.is_active && (isWaitlist || product.quantity > 0);
  const [favorite, setFavorite] = useState(false);
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const detailUrl = `/products/${product.id}`;
  const preorderUrl = `/preorder?product_id=${encodeURIComponent(product.id)}`;
  const orderLabel = product.order_type === "ORDER" ? "order" : "preorder";

  return (
    <article className="group flex h-full flex-col rounded-2xl bg-white p-[14px] shadow-[0_4px_18px_rgba(17,17,17,0.07)] transition-shadow duration-200 hover:shadow-[0_8px_24px_rgba(17,17,17,0.11)]">
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-[#F5F5F5]">
        {canInspect ? (
          <Link
            href={detailUrl}
            aria-label={`View ${product.name} details`}
            className="absolute inset-0 z-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-neutral-900"
          >
            <Image
              src={image.src}
              alt={image.alt}
              fill
              unoptimized
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          </Link>
        ) : (
          <Image
            src={image.src}
            alt={image.alt}
            fill
            unoptimized
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        )}

        {isWaitlist && product.is_active ? (
          <span className="pointer-events-none absolute left-3 top-3 z-10 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-2.5 py-[3px] text-[11px] text-[#404040]">
            Waitlist
          </span>
        ) : !available && (
          <span className="pointer-events-none absolute left-3 top-3 z-10 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-2.5 py-[3px] text-[11px] text-[#404040]">
            Unavailable
          </span>
        )}

        <button
          type="button"
          aria-label={
            favorite
              ? `Remove ${product.name} from this visit's wishlist`
              : `Add ${product.name} to this visit's wishlist only`
          }
          aria-pressed={favorite}
          title="Wishlist state lasts only while this card is open; it is not saved."
          onClick={() => setFavorite((current) => !current)}
          className="absolute right-3 top-3 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/70 bg-white/80 text-neutral-900 shadow-sm backdrop-blur-sm transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 active:scale-95"
        >
          <Heart
            className="h-[18px] w-[18px] transition-colors"
            fill={favorite ? "currentColor" : "none"}
            aria-hidden="true"
          />
        </button>
        <span className="sr-only" aria-live="polite">
          {favorite
            ? `${product.name} is in this visit's wishlist only; it is not saved to an account.`
            : ""}
        </span>
      </div>

      <div className="flex flex-1 flex-col pt-3">
        <p className="text-[11px] uppercase tracking-[0.1em] text-[#737373]">
          {siteConfig.name}
        </p>
        <h3 className="mt-1 font-sans text-[19px] font-bold leading-snug text-[#111111]">
          {canInspect ? (
            <Link
              href={detailUrl}
              className="rounded-xs transition-colors hover:text-neutral-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
            >
              {product.name}
            </Link>
          ) : (
            product.name
          )}
        </h3>

        {!isWaitlist && product.unit_price !== null && (
          <div className="mt-2">
            <PriceDisplay
              amount={product.unit_price}
              tone="neutral"
              className="text-[15px] font-medium text-[#1A1A1A]"
            />
          </div>
        )}

        {product.available_sizes.length > 0 && (
          <p className="mt-1.5 text-xs text-[#737373]">
            {product.available_sizes.join(" • ")}
          </p>
        )}

        <div className="mt-auto flex gap-2 pt-3">
          {isWaitlist && product.is_active ? (
            <button
              type="button"
              onClick={() => setWaitlistOpen(true)}
              aria-label={`Join waitlist for ${product.name}`}
              title="Join waitlist"
              className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg border border-[#E0E0E0] bg-white text-[#1A1A1A] transition-colors hover:bg-[#F5F5F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
            >
              <BellPlus className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          ) : available ? (
            <Link
              href={preorderUrl}
              aria-label={`Start ${orderLabel} for ${product.name}`}
              title={`Start ${orderLabel}`}
              className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg border border-[#E0E0E0] bg-white text-[#1A1A1A] transition-colors hover:bg-[#F5F5F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
            >
              <Check className="h-[18px] w-[18px]" aria-hidden="true" />
            </Link>
          ) : (
            <button
              type="button"
              disabled
              aria-label={`${product.name} is unavailable for preorder`}
              className="inline-flex h-[38px] w-[38px] shrink-0 cursor-not-allowed items-center justify-center rounded-lg border border-[#E0E0E0] bg-[#F5F5F5] text-neutral-500"
            >
              <Check className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          )}

          {isWaitlist && !product.is_customizable ? (
            <button
              type="button"
              disabled
              className="inline-flex h-[38px] flex-1 cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-[#E0E0E0] bg-[#F5F5F5] px-3 text-[13px] font-medium text-neutral-500"
            >
              <Shirt className="h-4 w-4" aria-hidden="true" />
              {product.customization_opens_at
                ? `Opens ${formatDate(`${product.customization_opens_at}T00:00:00`)}`
                : "Opening soon"}
            </button>
          ) : available ? (
            <Link
              href={detailUrl}
              className="inline-flex h-[38px] flex-1 items-center justify-center gap-2 rounded-lg border border-neutral-900 bg-neutral-900 px-3 text-[13px] font-medium text-white transition-colors hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
            >
              <Shirt className="h-4 w-4" aria-hidden="true" />
              Customize
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex h-[38px] flex-1 cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-[#E0E0E0] bg-[#F5F5F5] px-3 text-[13px] font-medium text-neutral-500"
            >
              <Shirt className="h-4 w-4" aria-hidden="true" />
              Unavailable
            </button>
          )}
        </div>
      </div>
      {isWaitlist && (
        <WaitlistSignupModal
          product={product}
          open={waitlistOpen}
          onClose={() => setWaitlistOpen(false)}
        />
      )}
    </article>
  );
}
