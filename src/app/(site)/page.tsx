import Link from "next/link";
import { ButtonLink } from "@/components/ButtonLink";
import { CtaBand } from "@/components/CtaBand";
import { Frame } from "@/components/Frame";
import { ProductTabs } from "@/components/ProductTabs";
import { ProductTile } from "@/components/ProductTile";
import { Reveal } from "@/components/Reveal";
import { security, workSteps } from "@/content/site";
import { getContent } from "@/lib/content";
import { getPublishedProducts } from "@/lib/products";

export default async function Home() {
  const [c, products] = await Promise.all([getContent(), getPublishedProducts()]);
  const hero = products.find((p) => p.cover);
  return (
    <>
      <section className="hero container center">
        <Reveal>
          <h1>{c.hero_title}</h1>
          <p className="lead">{c.hero_body}</p>
          <div className="actions">
            <ButtonLink href={c.cta_primary_href || "/products"}>{c.cta_primary_text}</ButtonLink>
            <ButtonLink href={c.cta_secondary_href || "/contact"} variant="secondary">{c.cta_secondary_text}</ButtonLink>
          </div>
        </Reveal>
        {hero && (
          <Reveal variant="img">
            <div className="stage"><Frame file={hero.cover} alt={`${hero.name} interface`} title={hero.name} priority /></div>
          </Reveal>
        )}
      </section>

      {products.length > 0 && (
        <section className="sec container" aria-labelledby="prod">
          <Reveal>
            <div className="sec-head">
              <div><p className="eyebrow">Products</p><h2 id="prod">Software built around how businesses actually work.</h2></div>
              <p className="lead">{c.company_intro}</p>
            </div>
          </Reveal>
          <div className="tiles">
            {products.map((p, i) => <Reveal key={p.id} variant="img" index={i}><ProductTile product={p} index={i} /></Reveal>)}
          </div>
        </section>
      )}

      {products.some((p) => p.cover) && (
        <section className="sec sec-tight container" aria-labelledby="exp">
          <Reveal>
            <div className="sec-head">
              <div><p className="eyebrow">Product experience</p><h2 id="exp">See each product at work.</h2></div>
              <p className="lead">Real screens from the applications, with the capabilities that exist today.</p>
            </div>
            <ProductTabs items={products.map((p) => ({ id: p.id, name: p.name, category: p.category, summary: p.short_description, features: p.features, href: `/products/${p.slug}`, cover: p.cover }))} />
          </Reveal>
        </section>
      )}

      {products.length > 0 && (
        <section className="sec sec-tight container" aria-labelledby="cap">
          <div className="split-sticky">
            <Reveal><p className="eyebrow">Capabilities</p><h2 id="cap">What each product does.</h2></Reveal>
            <Reveal>
              {products.map((p) => (
                <div key={p.id}>
                  <p className="group-label">{p.name}</p>
                  <ul className="rows">
                    {p.features.slice(0, 5).map((f, i) => (
                      <li key={`${i}-${f}`}><span className="n">{String(i + 1).padStart(2, "0")}</span><span className="t">{f}</span><span className="tag">{p.category}</span></li>
                    ))}
                  </ul>
                </div>
              ))}
            </Reveal>
          </div>
        </section>
      )}

      <section className="sec sec-tight container" aria-labelledby="sec">
        <Reveal>
          <div className="sec-head">
            <div><p className="eyebrow">Engineering and security</p><h2 id="sec">Built to be relied on.</h2></div>
            <p className="lead">How we approach reliability and security. We make no certification or compliance claims that have not been independently verified.</p>
          </div>
          {security.map((s) => <div className="detail" key={s.title}><h3>{s.title}</h3><p>{s.body}</p></div>)}
        </Reveal>
      </section>

      <section className="sec sec-tight container" aria-labelledby="how">
        <Reveal>
          <div className="sec-head">
            <div><p className="eyebrow">How we work</p><h2 id="how">From requirement to a product you can maintain.</h2></div>
            <p className="lead">A simple, repeatable approach to building technology for business.</p>
          </div>
          <ol className="steps">{workSteps.map((s) => <li key={s.title}><h3>{s.title}</h3><p>{s.body}</p></li>)}</ol>
        </Reveal>
        <p style={{ marginTop: "2.5rem" }}><Link className="link-arrow" href="/about">About {"Mathionix"}</Link></p>
      </section>

      <CtaBand />
    </>
  );
}
