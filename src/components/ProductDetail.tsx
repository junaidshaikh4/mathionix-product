import { ButtonLink } from "./ButtonLink";
import { FaqList } from "./FaqList";
import { Frame } from "./Frame";
import { JsonLd } from "./JsonLd";
import { Reveal } from "./Reveal";
import { Win } from "./Win";
import { FeatureRows } from "./product/FeatureRows";
import { InterfaceTabs } from "./product/InterfaceTabs";
import { SITE_URL, security } from "@/content/site";
import { splitFeature } from "@/lib/feature-text";
import { imageUrl } from "@/lib/image-url";
import { blockImage } from "@/lib/product-images";
import type { Product } from "@/lib/products";

const Head = ({ eyebrow, title, id, lead }: { eyebrow: string; title: string; id: string; lead?: string }) => (
  <Reveal>
    <div className="sec-head"><div><p className="eyebrow">{eyebrow}</p><h2 id={id}>{title}</h2></div>{lead ? <p className="lead">{lead}</p> : <span />}</div>
  </Reveal>
);

/**
 * Single template for every product page (public and admin preview). Every section is driven by the product's CMS data and is
 * omitted when it has no content, so nothing is ever filled with placeholders.
 */
export function ProductDetail({ product: p }: { product: Product }) {
  const screens = [p.cover, ...p.screenshots.map((x) => x.file)].filter((f): f is string => !!f);
  const blocks = (k: string) => p.blocks.filter((b) => b.kind === k);
  const [features, steps, problems, integrations] = [blocks("feature"), blocks("step"), blocks("problem"), blocks("integration")];
  const highlights = (p.features.length ? p.features.map((f) => splitFeature(f).title) : features.map((b) => b.title)).slice(0, 3);
  const hasFeatures = features.length > 0 || p.features.length > 0;
  const demoHref = p.demo_url || "/contact";
  const primaryHref = p.cta_primary_href || p.product_url || (hasFeatures ? "#features" : "/products");
  const secondaryHref = p.cta_secondary_href || demoHref;
  const primary = p.cta_primary_label || "Explore Product";
  const secondary = p.cta_secondary_label || "Request a Demo";
  const paras = p.full_description.split(/\n{2,}/).filter(Boolean);
  const explainImg = screens[1] ?? screens[0];
  const interfaceScreens = [p.cover ? { file: p.cover, caption: "" } : null, ...p.screenshots.map((s) => ({ file: s.file, caption: s.caption }))].filter((s): s is { file: string; caption: string } => !!s);

  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "SoftwareApplication", name: p.name, description: p.short_description, applicationCategory: "BusinessApplication", url: `${SITE_URL}/products/${p.slug}` }} />

      {/* 1. Hero */}
      <section className="hero container center">
        <Reveal>
          {p.logo && <img src={imageUrl(p.logo, 112)} alt={`${p.name} logo`} width={56} height={56} className="product-logo" style={{ marginInline: "auto" }} />}
          <p className="eyebrow">{p.category}</p>
          <h1>{p.headline || p.name}</h1>
          <p className="lead">{p.short_description}</p>
          {highlights.length > 0 && <ul className="highlights">{highlights.map((h, i) => <li key={`${i}-${h}`}>{h}</li>)}</ul>}
          <div className="actions">
            <ButtonLink href={primaryHref}>{primary}</ButtonLink>
            <ButtonLink href={secondaryHref} variant="secondary">{secondary}</ButtonLink>
          </div>
        </Reveal>
      </section>
      {screens.length > 0 && (
        <section className="showcase container" aria-label={`${p.name} interface`}>
          <div className="showcase-stage">
            <div className="showcase-bg" aria-hidden="true" />
            <div className="showcase-wins">
              <Win file={screens[0]} alt={`${p.name} workspace`} title={p.name} className={`win-main ${screens.length > 1 ? "" : "win-wide"}`} eager />
              {screens[1] && <Win file={screens[1]} alt={`${p.name} second screen`} title={p.name} className="win-side" />}
            </div>
          </div>
        </section>
      )}

      {/* 2. Explain the product */}
      {(paras.length > 0 || problems.length > 0) && (
        <section className="container sec" aria-labelledby="explain">
          <Head eyebrow="Overview" title={`What ${p.name} does, and the problems it addresses.`} id="explain" />
          <div className="explain">
            <div>
              {paras.map((para, i) => <Reveal key={i}><p className="lead" style={{ maxWidth: "none" }}>{para}</p></Reveal>)}
              {problems.length > 0 && (
                <ol className="rows problems">
                  {problems.map((b, i) => (
                    <li key={`${i}-${b.title}`}><span className="n">{String(i + 1).padStart(2, "0")}</span><span className="t"><strong>{b.title}</strong>{b.body && <span className="tile-desc">{b.body}</span>}</span></li>
                  ))}
                </ol>
              )}
            </div>
            {explainImg && <Reveal variant="img"><div className="stage" style={{ marginTop: 0 }}><Frame file={explainImg} alt={`${p.name} overview`} title={p.name} /></div></Reveal>}
          </div>
        </section>
      )}

      {/* 3. Feature showcase (falls back to the plain feature list when no sections have been written yet) */}
      {features.length > 0 ? (
        <section className="container sec-tight" id="features" aria-labelledby="features-h">
          <Head eyebrow="Features" title={`What ${p.name} includes.`} id="features-h" lead="Each capability, shown in the application." />
          <FeatureRows product={p} demoHref={demoHref} />
        </section>
      ) : p.features.length > 0 ? (
        <section className="container sec-tight" id="features" aria-labelledby="features-h">
          <Head eyebrow="Features" title={`What ${p.name} includes.`} id="features-h" lead="The capabilities available in the product today." />
          <ul className="feature-grid">
            {p.features.map((f, i) => (
              <li key={`${i}-${f}`}><Reveal variant="img" index={i % 3}><div className={`feature-card ${i % 2 ? "tone-sage" : ""}`}><span className="n">{String(i + 1).padStart(2, "0")}</span><div><h3>{splitFeature(f).title}</h3>{splitFeature(f).desc && <p className="feature-desc">{splitFeature(f).desc}</p>}</div></div></Reveal></li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* 4. Workflow */}
      {steps.length > 0 && (
        <section className="band" aria-labelledby="workflow">
          <div className="container sec">
            <Head eyebrow="How it works" title="From first login to results." id="workflow" />
            <ol className="workflow">
              {steps.map((b, i) => {
                const img = blockImage(p, b.image_ref);
                return (
                  <li key={`${i}-${b.title}`}>
                    <Reveal index={i % 3}>
                      <div className={`wf-row ${img ? "" : "no-img"}`}>
                        <div><span className="wf-n">{String(i + 1).padStart(2, "0")}</span><h3>{b.title}</h3>{b.body && <p className="lead">{b.body}</p>}</div>
                        {img && <div className="stage" style={{ marginTop: 0 }}><Frame file={img} alt={`${p.name}: ${b.title}`} title={p.name} /></div>}
                      </div>
                    </Reveal>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      )}

      {/* 5. Interface showcase */}
      {interfaceScreens.length > 0 && (
        <section className="container sec" aria-labelledby="iface">
          <Head eyebrow="Interface" title="The application, screen by screen." id="iface" lead="Real screens from the product." />
          <Reveal><InterfaceTabs name={p.name} screens={interfaceScreens} /></Reveal>
        </section>
      )}

      {/* 6. Business benefits */}
      {p.benefits.length > 0 && (
        <section className="band" aria-labelledby="benefits">
          <div className="container sec">
            <Head eyebrow="Benefits" title={`What ${p.name} means for the business.`} id="benefits" />
            <ul className="benefit-list">
              {p.benefits.map((b, i) => {
                const { title, desc } = splitFeature(b);
                return <li key={`${i}-${b}`}><Reveal index={i % 3}><div className="benefit"><span className="n">{String(i + 1).padStart(2, "0")}</span><h3>{title}</h3>{desc && <p>{desc}</p>}</div></Reveal></li>;
              })}
            </ul>
            {p.useCases.length > 0 && (
              <Reveal>
                <div className="detail"><h3>Use cases</h3><ul className="list-lines">{p.useCases.map((u, i) => <li key={`${i}-${u}`}>{u}</li>)}</ul></div>
              </Reveal>
            )}
          </div>
        </section>
      )}

      {/* 7. Security and reliability (site-wide statements, limited to controls we can stand behind) */}
      <section className="container sec" aria-labelledby="sec">
        <Reveal>
          <div className="sec-head"><div><p className="eyebrow">Security and reliability</p><h2 id="sec">Built to be relied on.</h2></div><span /></div>
          {security.map((s) => <div className="detail" key={s.title}><h3>{s.title}</h3><p>{s.body}</p></div>)}
        </Reveal>
      </section>

      {/* 8. Integrations, only when real ones are listed */}
      {integrations.length > 0 && (
        <section className="container sec-tight" aria-labelledby="integrations">
          <Head eyebrow="Integrations" title="Integrations and compatibility." id="integrations" />
          <ul className="integrations">
            {integrations.map((b, i) => <li key={`${i}-${b.title}`}><Reveal index={i % 3}><div className="integration"><h3>{b.title}</h3>{b.body && <p>{b.body}</p>}</div></Reveal></li>)}
          </ul>
        </section>
      )}

      {/* 9. FAQ */}
      {p.faqs.length > 0 && (
        <section className="container sec" aria-labelledby="faq">
          <Reveal><div className="sec-head"><div><p className="eyebrow">FAQ</p><h2 id="faq">Common questions.</h2></div><span /></div><FaqList items={p.faqs} /></Reveal>
        </section>
      )}

      {/* 10. Final CTA */}
      <section className="container sec">
        <Reveal>
          <div className="cta-panel">
            <h2>Ready to improve the way your business works?</h2>
            <p className="lead">Explore our platform and discover how the right technology can simplify your business operations.</p>
            <div className="actions">
              <ButtonLink href={primaryHref}>{primary}</ButtonLink>
              <ButtonLink href={secondaryHref} variant="secondary">{secondary}</ButtonLink>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
