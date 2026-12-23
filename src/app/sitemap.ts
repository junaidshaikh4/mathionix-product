import type { MetadataRoute } from "next";
import { SITE_URL } from "@/content/site";
import { getPublishedProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/products", "/about", "/contact"].map((p) => ({ url: SITE_URL + p }));
  return [...pages, ...getPublishedProducts().map((p) => ({ url: `${SITE_URL}/products/${p.slug}`, lastModified: new Date(p.updated_at) }))];
}
