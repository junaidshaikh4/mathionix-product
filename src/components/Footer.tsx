import Link from "next/link";
import type { Product } from "@/lib/products";

const SOCIAL = [["social_linkedin", "LinkedIn"], ["social_x", "X"], ["social_github", "GitHub"]] as const;

export function Footer({ content: c, products }: { content: Record<string, string>; products: Product[] }) {
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <p className="logo">Mathionix</p>
          <p className="muted">{c.footer_text}</p>
        </div>
        <nav aria-label="Products">
          <h2 className="eyebrow">Products</h2>
          <ul>{products.map((p) => <li key={p.id}><Link href={`/products/${p.slug}`}>{p.name}</Link></li>)}</ul>
        </nav>
        <nav aria-label="Company">
          <h2 className="eyebrow">Company</h2>
          <ul>
            <li><Link href="/about">About Us</Link></li>
            <li><Link href="/contact">Contact</Link></li>
            <li><Link href="/contact">Book a Demo</Link></li>
          </ul>
          <h2 className="eyebrow" style={{ marginTop: "1.5rem" }}>Legal</h2>
          <ul>
            <li><Link href="/privacy">Privacy Policy</Link></li>
            <li><Link href="/terms">Terms and Conditions</Link></li>
          </ul>
        </nav>
        <div>
          <h2 className="eyebrow">Contact</h2>
          <ul>
            {c.contact_email && <li><a href={`mailto:${c.contact_email}`}>{c.contact_email}</a></li>}
            {c.contact_phone && <li>{c.contact_phone}</li>}
            {c.contact_address && <li>{c.contact_address}</li>}
            {SOCIAL.filter(([k]) => c[k]).map(([k, label]) => <li key={k}><a href={c[k]} rel="noopener noreferrer">{label}</a></li>)}
          </ul>
        </div>
      </div>
      <div className="container footer-base muted">© {new Date().getFullYear()} Mathionix. All rights reserved.</div>
    </footer>
  );
}
