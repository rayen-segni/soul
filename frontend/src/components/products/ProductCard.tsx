import Link from "next/link";
import Image from "next/image";
import { getProductImage } from "@/config/media";
import { PriceDisplay } from "@/components/ui/PriceDisplay";
import { getColorSwatchHex } from "@/lib/utils/format";
import type { ProductResponse } from "@/types/api";

export function ProductCard({ product }: { product: ProductResponse }) {
  const image = getProductImage(product);
  const isOutOfStock = product.quantity <= 0;

  return (
    <Link
      href={`/products/${product.id}`}
      className="group flex h-full flex-col border border-line bg-cloud transition-colors duration-200 hover:border-navy/40"
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-stone-light">
        <Image
          src={image.src}
          alt={image.alt}
          fill
          unoptimized
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
        {isOutOfStock && (
          <span className="absolute left-3 top-3 border border-line-strong bg-cloud px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.1em] text-graphite">
            Unavailable
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between gap-4 p-4 sm:p-5">
        <div>
          <p className="text-[11px] uppercase tracking-[0.1em] text-mushroom">
            {product.reference}
          </p>
          <h3 className="mt-1 font-heading text-base font-medium leading-snug text-graphite transition-colors group-hover:text-navy">
            {product.name}
          </h3>
        </div>

        <div className="flex items-end justify-between gap-3 border-t border-line pt-3">
          <PriceDisplay amount={product.unit_price} className="text-sm" />

          {product.available_colors.length > 0 && (
            <div
              className="flex items-center gap-1.5"
              aria-label={`Available colors: ${product.available_colors.join(", ")}`}
            >
              {product.available_colors.slice(0, 4).map((color) => {
                const hex = getColorSwatchHex(color);
                if (!hex) {
                  return (
                    <span key={color} className="text-[11px] text-muted">
                      {color}
                    </span>
                  );
                }
                return (
                  <span
                    key={color}
                    title={color}
                    style={{ backgroundColor: hex }}
                    className="h-3 w-3 border border-graphite/25"
                  />
                );
              })}
              {product.available_colors.length > 4 && (
                <span className="text-[11px] text-muted">
                  +{product.available_colors.length - 4}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
