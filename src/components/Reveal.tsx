"use client";

import { useEffect, useRef } from "react";

/**
 * Fades content up once as it enters the viewport. The reveal class is added imperatively after mount, so server HTML is fully
 * visible (no-JS and reduced-motion users never see hidden content) and content already on screen never flickers.
 */
export function Reveal({ children, className = "", variant = "up", index = 0 }: { children: React.ReactNode; className?: string; variant?: "up" | "img"; index?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return;
    el.classList.add(variant === "img" ? "reveal-img" : "reveal");
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add("is-in"); io.disconnect(); } }, { threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
  }, [variant]);
  return <div ref={ref} className={className} style={{ "--i": index } as React.CSSProperties}>{children}</div>;
}
