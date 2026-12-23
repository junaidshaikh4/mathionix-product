import { ButtonLink } from "./ButtonLink";
import { CtaBand } from "./CtaBand";
import { FaqList } from "./FaqList";
import { JsonLd } from "./JsonLd";
import { Reveal } from "./Reveal";
import { ScreenGallery } from "./ScreenGallery";
import { SITE_URL, security } from "@/content/site";
import { splitFeature } from "@/lib/feature-text";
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
  const screens = [p.cover, ...p.screenshots.map((x) => x.file)].filter((f): f is string => !!f);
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
      </section>

      {screens.length > 0 && (
        <section className="showcase container" aria-label="Product interface"><ScreenGallery name={p.name} screens={screens} /></section>
      )}

      <div className="container sec">
        {p.full_description && <Reveal><div className="prose">{p.full_description.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}</div></Reveal>}
      </div>

      {p.features.length > 0 && (
        <section className="container sec-tight" aria-labelledby="features">
          <Reveal>
            <div className="sec-head"><div><p className="eyebrow">Features</p><h2 id="features">What {p.name} includes.</h2></div><p className="lead">The capabilities available in the product today.</p></div>
          </Reveal>
          <ul className="feature-grid">
            {p.features.map((f, i) => (
              <li key={`${i}-${f}`}><Reveal variant="img" index={i % 3}><div className={`feature-card ${i % 2 ? "tone-sage" : ""}`}><span className="n">{String(i + 1).padStart(2, "0")}</span><div><h3>{splitFeature(f).title}</h3>{splitFeature(f).desc && <p className="feature-desc">{splitFeature(f).desc}</p>}</div></div></Reveal></li>
            ))}
          </ul>
        </section>
      )}

      {(p.benefits.length > 0 || p.useCases.length > 0) && (
        <div className="container sec-tight">
          <Rows title="Benefits" items={p.benefits} />
          <Rows title="Use cases" items={p.useCases} />
        </div>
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
