import { CtaBand } from "@/components/CtaBand";
import { ProductTile } from "@/components/ProductTile";
import { Reveal } from "@/components/Reveal";
import { getPublishedProducts } from "@/lib/products";
import { pageMeta } from "@/lib/metadata";

export const metadata = pageMeta("Products", "Our business software and AI applications, built around real operational needs.", "/products");

export default async function Products() {
  const products = await getPublishedProducts();
  return (
    <>
      <section className="container page-head">
        <p className="eyebrow">Products</p>
        <h1>Built for real business work.</h1>
        <p className="lead">Each product is built to solve a defined business problem.</p>
      </section>
      <section className="container">
        <div className="tiles">
          {products.map((p, i) => <Reveal key={p.id} variant="img" index={i}><ProductTile product={p} index={i} /></Reveal>)}
        </div>
        {products.length === 0 && <p className="muted">No products are published yet.</p>}
      </section>
      <CtaBand />
    </>
  );
}
