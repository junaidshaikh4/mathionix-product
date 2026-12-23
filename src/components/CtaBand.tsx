import { ButtonLink } from "./ButtonLink";
import { Reveal } from "./Reveal";

export function CtaBand({ title = "Talk to our team", body = "Book a demo or ask us about your requirements." }: { title?: string; body?: string }) {
  return (
    <section className="container sec">
      <Reveal>
        <div className="cta-panel">
          <h2>{title}</h2>
          <p className="lead">{body}</p>
          <div className="actions">
            <ButtonLink href="/contact">Book a Demo</ButtonLink>
            <ButtonLink href="/products" variant="secondary">Explore Our Products</ButtonLink>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
