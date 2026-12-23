import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/ProductDetail";
import { getProductById } from "@/lib/products";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Preview" };

export default async function Preview({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("content");
  const p = await getProductById(Number((await params).id));
  if (!p) notFound();
  return (<><p className="preview-banner" role="note">Preview — status: {p.status}. This page is not public unless published.</p><ProductDetail product={p} /></>);
}
