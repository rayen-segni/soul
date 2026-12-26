import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { fetchPublicProducts } from "@/lib/api/server-client";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = siteConfig.url.replace(/\/+$/, "");

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${baseUrl}/shop`, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/about`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/feedback`, changeFrequency: "weekly", priority: 0.5 },
    { url: `${baseUrl}/contact`, changeFrequency: "monthly", priority: 0.4 },
  ];

  try {
    const products = await fetchPublicProducts({ page: 1, page_size: 100 }, 300);
    const productRoutes: MetadataRoute.Sitemap = products.items
      .filter((product) => product.order_type !== "WAITLIST" || product.is_customizable)
      .map((product) => ({
        url: `${baseUrl}/products/${product.id}`,
        lastModified: product.updated_at ? new Date(product.updated_at) : undefined,
        changeFrequency: "daily",
        priority: 0.8,
      }));
    return [...staticRoutes, ...productRoutes];
  } catch {
    return staticRoutes;
  }
}
