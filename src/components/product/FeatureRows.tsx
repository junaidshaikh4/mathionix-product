import Link from "next/link";
import { Frame } from "../Frame";
import { Reveal } from "../Reveal";
import { blockImage } from "@/lib/product-images";
import type { Product } from "@/lib/products";

/** Alternating text / screenshot sections, one per feature block. Rows without an image become a single editorial column. */
export function FeatureRows({ product: p, demoHref }: { product: Product; demoHref: string }) {
  const features = p.blocks.filter((b) => b.kind === "feature");
  return (
    <div className="feature-rows">
      {features.map((b, i) => {
        const img = blockImage(p, b.image_ref);
        return (
          <Reveal key={`${i}-${b.title}`}>
            <article className={`feature-row ${i % 2 ? "is-flip" : ""} ${img ? "" : "no-img"}`}>
              <div className="feature-copy">
                <p className="eyebrow">{String(i + 1).padStart(2, "0")}</p>
                <h3>{b.title}</h3>
                {b.body && <p className="lead">{b.body}</p>}
                {b.bullets.length > 0 && <ul className="tile-list">{b.bullets.slice(0, 3).map((x, n) => <li key={`${n}-${x}`}><span>{x}</span></li>)}</ul>}
                <Link className="link-arrow" href={demoHref}>See it in a demo</Link>
              </div>
              {img && <div className={`stage ${i % 2 ? "tone-sage" : ""}`} style={{ marginTop: 0 }}><Frame file={img} alt={`${p.name}: ${b.title}`} title={p.name} /></div>}
            </article>
          </Reveal>
        );
      })}
    </div>
  );
}
