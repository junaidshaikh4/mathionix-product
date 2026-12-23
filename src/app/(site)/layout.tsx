import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL } from "@/content/site";
import { getContent } from "@/lib/content";
import { getPublishedProducts } from "@/lib/products";

// Content comes from the database and changes in /admin; reads are local and cheap, so pages render per request.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const c = await getContent();
  return { title: { default: c.seo_title, template: "%s | Mathionix" }, description: c.seo_description };
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [c, products] = await Promise.all([getContent(), getPublishedProducts()]);
  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <Header products={products.map((p) => ({ label: p.name, href: `/products/${p.slug}` }))} />
      <main id="main">{children}</main>
      <Footer content={c} products={products} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Organization", name: "Mathionix", url: SITE_URL, email: c.contact_email }} />
    </>
  );
}
