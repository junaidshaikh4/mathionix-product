import Link from "next/link";
import { Frame } from "./Frame";
import type { Product } from "@/lib/products";

/** Large tinted tile; each product alternates tone so it keeps its own personality inside one system. */
export function ProductTile({ product: p, index }: { product: Product; index: number }) {
  return (
    <article className={`tile ${index % 2 ? "tone-sage" : ""}`}>
      <p className="eyebrow">{p.category}</p>
      <h3>{p.name}</h3>
      <p className="muted">{p.short_description}</p>
      <ul className="tile-list">{p.features.slice(0, 3).map((f, i) => <li key={`${i}-${f}`}>{f}</li>)}</ul>
      <div className="actions" style={{ marginTop: 0, marginBottom: "2rem", gap: "1.5rem" }}>
        <Link className="link-arrow" href={`/products/${p.slug}`}>Explore product</Link>
        <Link className="link-arrow" href="/contact">Request a demo</Link>
      </div>
      <Frame file={p.cover} alt={`${p.name} interface`} title={p.name} />
    </article>
  );
}
