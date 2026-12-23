import { ButtonLink } from "./ButtonLink";
import { CtaBand } from "./CtaBand";
import { FaqList } from "./FaqList";
import { Frame } from "./Frame";
import { JsonLd } from "./JsonLd";
import { Reveal } from "./Reveal";
import { SITE_URL, security } from "@/content/site";
import { imageUrl } from "@/lib/image-url";
import type { Product } from "@/lib/products";

const Rows = ({ title, items }: { title: string; items: string[] }) =>
  items.length ? (
    <Reveal>
      <div className="detail"><h3>{title}</h3><ul className="list-lines">{items.map((text, i) => <li key={`${i}-${text}`}>{text}</li>)}</ul></div>
    </Reveal>
  ) : null;

/** Single template for every product page (public and admin preview). */
export function ProductDetail({ product: p }: { product: Product }) {
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "SoftwareApplication", name: p.name, description: p.short_description, applicationCategory: "BusinessApplication", url: `${SITE_URL}/products/${p.slug}` }} />
      <section className="hero container center">
        <Reveal>
          {p.logo && <img src={imageUrl(p.logo, 112)} alt={`${p.name} logo`} width={56} height={56} className="product-logo" style={{ marginInline: "auto" }} />}
          <p className="eyebrow">{p.category}</p>
          <h1>{p.name}</h1>
          <p className="lead">{p.short_description}</p>
          <div className="actions">
            <ButtonLink href={p.demo_url || "/contact"}>Book a Demo</ButtonLink>
            {p.product_url && <ButtonLink href={p.product_url} variant="secondary">Open Application</ButtonLink>}
          </div>
        </Reveal>
        {p.cover && <Reveal variant="img"><div className="stage"><Frame file={p.cover} alt={`${p.name} overview`} title={p.name} priority /></div></Reveal>}
      </section>

      <div className="container sec">
        {p.full_description && <Reveal><div className="prose">{p.full_description.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}</div></Reveal>}
        <div style={{ marginTop: "3rem" }}>
          <Rows title="Key features" items={p.features} />
          <Rows title="Benefits" items={p.benefits} />
          <Rows title="Use cases" items={p.useCases} />
        </div>
      </div>

      {p.screenshots.length > 0 && (
        <section className="container sec-tight" aria-label="Product interface">
          <div className="shots">
            {p.screenshots.map((s, i) => (
              <Reveal key={s.id} variant="img"><div className={`stage ${i % 2 ? "tone-sage" : ""}`} style={{ marginTop: 0 }}><Frame file={s.file} alt={`${p.name} screenshot ${i + 1}`} title={p.name} /></div></Reveal>
            ))}
          </div>
        </section>
      )}

      {p.faqs.length > 0 && (
        <section className="container sec" aria-labelledby="faq">
          <Reveal><div className="sec-head"><div><p className="eyebrow">FAQ</p><h2 id="faq">Common questions.</h2></div><span /></div><FaqList items={p.faqs} /></Reveal>
        </section>
      )}

      <section className="container sec" aria-labelledby="sec">
        <Reveal>
          <div className="sec-head"><div><p className="eyebrow">Security and reliability</p><h2 id="sec">Built to be relied on.</h2></div><span /></div>
          {security.map((s) => <div className="detail" key={s.title}><h3>{s.title}</h3><p>{s.body}</p></div>)}
        </Reveal>
      </section>
      <CtaBand title="See it in practice" body="Request a demo and we will walk through how it fits your operations." />
    </>
  );
}
