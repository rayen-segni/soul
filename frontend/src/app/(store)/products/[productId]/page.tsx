import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { siteConfig } from "@/config/site";
import { getProductImage } from "@/config/media";
import { fetchPublicFeedbacks, fetchPublicProduct } from "@/lib/api/server-client";
import { ApiError } from "@/lib/api/errors";
import { ProductDetailClient } from "@/components/products/ProductDetailClient";
import { FeedbackSection } from "@/components/feedback/FeedbackSection";

export const dynamic = "force-dynamic";

interface ProductPageProps {
  params: Promise<{ productId: string }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { productId } = await params;
  try {
    const product = await fetchPublicProduct(productId, false);
    const image = getProductImage(product);
    const description =
      product.description ??
      `${product.name} (${product.reference}) — available for preorder.`;

    return {
      title: product.name,
      description,
      alternates: { canonical: `/products/${product.id}` },
      openGraph: {
        title: `${product.name} | ${siteConfig.name}`,
        description,
        url: `${siteConfig.url}/products/${product.id}`,
        images: [{ url: image.src, alt: image.alt }],
      },
    };
  } catch {
    return {
      title: "Product",
      description: "Product details and preorder availability.",
    };
  }
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { productId } = await params;

  let product;
  try {
    product = await fetchPublicProduct(productId, false);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 422)) {
      notFound();
    }
    throw err;
  }

  let initialFeedbacks = null;
  try {
    initialFeedbacks = await fetchPublicFeedbacks(
      { product_id: product.id, page: 1, page_size: 10 },
      30,
    );
  } catch {
    // Allow FeedbackSection to display its own error state on client if needed
  }

  const image = getProductImage(product);
  const absoluteImageUrl = /^https?:\/\//i.test(image.src)
    ? image.src
    : `${siteConfig.url.replace(/\/+$/, "")}${image.src}`;
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.reference,
    description: product.description ?? undefined,
    image: absoluteImageUrl,
    ...(product.order_type !== "WAITLIST" && product.unit_price !== null
      ? {
          offers: {
            "@type": "Offer",
            url: `${siteConfig.url.replace(/\/+$/, "")}/products/${product.id}`,
            priceCurrency: siteConfig.currencyCode,
            price: product.unit_price,
            availability:
              product.is_active && product.quantity > 0
                ? product.order_type === "ORDER"
                  ? "https://schema.org/InStock"
                  : "https://schema.org/PreOrder"
                : "https://schema.org/OutOfStock",
          },
        }
      : {}),
  };

  return (
    <div className="container-editorial py-10 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <div className="mb-8">
        <Link
          href="/shop"
          className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.12em] text-muted transition-colors hover:text-navy"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to collection
        </Link>
      </div>

      <ProductDetailClient product={product} />

      <div className="mt-20 border-t border-line pt-14">
        <FeedbackSection
          productId={product.id}
          initialData={initialFeedbacks}
          heading="Product feedback"
          description="Notes submitted by visitors and customers for this item."
        />
      </div>
    </div>
  );
}
