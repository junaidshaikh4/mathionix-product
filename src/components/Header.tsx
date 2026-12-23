"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type NavLink = { label: string; href: string };

export function Header({ products }: { products: NavLink[] }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const plain: NavLink[] = [{ label: "Home", href: "/" }];
  const after: NavLink[] = [{ label: "About Us", href: "/about" }, { label: "Contact", href: "/contact" }];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className={`header ${scrolled || open ? "is-scrolled" : ""}`}>
      <div className="container header-row">
        <Link href="/" className="logo" aria-label="Mathionix home">Mathionix</Link>
        <nav id="site-nav" onClick={() => setOpen(false)} className={`nav ${open ? "is-open" : ""}`} aria-label="Primary">
          {[...plain].map((n) => <Link key={n.href} href={n.href} aria-current={pathname === n.href ? "page" : undefined}>{n.label}</Link>)}
          <div className="has-menu">
            <Link href="/products" aria-current={pathname.startsWith("/products") ? "page" : undefined}>Products</Link>
            {products.length > 0 && (
              <div className="menu">
                {products.map((p) => <Link key={p.href} href={p.href}>{p.label}</Link>)}
              </div>
            )}
          </div>
          {after.map((n) => <Link key={n.href} href={n.href} aria-current={pathname === n.href ? "page" : undefined}>{n.label}</Link>)}
          <Link href="/contact" className="btn btn-primary nav-cta">Book a Demo</Link>
        </nav>
        <button type="button" className="menu-btn" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>
          {open ? "Close" : "Menu"}
        </button>
      </div>
    </header>
  );
}
