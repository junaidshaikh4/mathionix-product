import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/ProductDetail";
import { getPublishedBySlug } from "@/lib/products";
import { pageMeta } from "@/lib/metadata";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const p = await getPublishedBySlug((await params).slug);
  if (!p) return {};
  return pageMeta(p.seo_title || p.name, p.seo_description || p.short_description, `/products/${p.slug}`);
}

export default async function ProductPage({ params }: Props) {
  const p = await getPublishedBySlug((await params).slug);
  if (!p) notFound();
  return <ProductDetail product={p} />;
}
