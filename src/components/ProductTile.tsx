import { ButtonLink } from "./ButtonLink";
import { splitFeature } from "@/lib/feature-text";
import type { Product } from "@/lib/products";

/** Compact tinted card; each product alternates tone so it keeps its own personality inside one system. */
export function ProductTile({ product: p, index }: { product: Product; index: number }) {
  return (
    <article className={`tile ${index % 2 ? "tone-sage" : ""}`}>
      <p className="eyebrow">{p.category}</p>
      <h3>{p.name}</h3>
      <p className="muted">{p.short_description}</p>
      <ul className="tile-list">
        {p.features.slice(0, 3).map((f, i) => {
          const { title, desc } = splitFeature(f);
          return <li key={`${i}-${f}`}><span><strong>{title}</strong>{desc && <span className="tile-desc">{desc}</span>}</span></li>;
        })}
      </ul>
      <div className="actions tile-actions">
        <ButtonLink href={`/products/${p.slug}`}>Explore product</ButtonLink>
        <ButtonLink href="/contact" variant="secondary">Request a demo</ButtonLink>
      </div>
    </article>
  );
}
