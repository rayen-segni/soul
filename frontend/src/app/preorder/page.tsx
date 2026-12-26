import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { fetchPublicProduct } from "@/lib/api/server-client";
import { ApiError } from "@/lib/api/errors";
import { PreorderClient } from "@/components/orders/PreorderClient";
import { EmptyState } from "@/components/ui/States";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Preorder",
  description: "Submit a preorder as a guest or authenticated customer.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface PreorderPageProps {
  searchParams: Promise<{
    product_id?: string;
    quantity?: string;
    color?: string;
    size?: string;
  }>;
}

export default async function PreorderPage({ searchParams }: PreorderPageProps) {
  const params = await searchParams;
  const productId = params.product_id?.trim();

  if (!productId) {
    return (
      <div className="container-editorial py-16">
        <EmptyState
          title="No product selected"
          description="Select an item, color, size, and quantity from the collection to place a preorder."
          action={
            <Link href="/shop">
              <Button size="sm">Browse collection</Button>
            </Link>
          }
        />
      </div>
    );
  }

  let product;
  try {
    product = await fetchPublicProduct(productId, false);
  } catch (err) {
    const message =
      err instanceof ApiError && err.status === 404
        ? "This product is no longer available for preorder."
        : "Unable to load product details right now.";
    return (
      <div className="container-editorial py-16">
        <EmptyState
          title="Preorder unavailable"
          description={message}
          action={
            <Link href="/shop">
              <Button size="sm">Return to collection</Button>
            </Link>
          }
        />
      </div>
    );
  }

  if (product.order_type === "WAITLIST") {
    return (
      <div className="container-editorial py-16">
        <EmptyState
          title="This product is on the waitlist"
          description="Waitlist products accept interest signups rather than orders. Join from the collection card."
          action={
            <Link href="/shop">
              <Button size="sm">Return to collection</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const quantity = Number.parseInt(params.quantity ?? "1", 10);

  return (
    <div className="container-editorial py-10 sm:py-14">
      <div className="mb-8">
        <Link
          href={`/products/${product.id}`}
          className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.12em] text-muted transition-colors hover:text-navy"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to {product.name}
        </Link>
      </div>

      <PreorderClient
        product={product}
        initialQuantity={Number.isFinite(quantity) && quantity > 0 ? quantity : 1}
        initialColor={params.color ?? ""}
        initialSize={params.size ?? ""}
      />
    </div>
  );
}
