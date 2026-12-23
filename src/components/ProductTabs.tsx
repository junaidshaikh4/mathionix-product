"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { imageUrl } from "@/lib/image-url";

export type TabItem = { id: number; name: string; category: string; summary: string; features: string[]; href: string; cover: string | null };

/** Segmented control + panel. Arrow keys / Home / End move between tabs (WAI-ARIA tabs pattern). */
export function ProductTabs({ items }: { items: TabItem[] }) {
  const [active, setActive] = useState(0);
  const uid = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  if (items.length === 0) return null;

  const onKey = (e: React.KeyboardEvent) => {
    const last = items.length - 1;
    const next = e.key === "ArrowRight" ? (active + 1) % items.length : e.key === "ArrowLeft" ? (active + last) % items.length : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    refs.current[next]?.focus();
  };

  return (
    <div>
      <div className="tabs-bar" role="tablist" aria-label="Products" onKeyDown={onKey}>
        {items.map((t, i) => (
          <button key={t.id} ref={(el) => { refs.current[i] = el; }} role="tab" type="button" className="tab" id={`${uid}-t${i}`} aria-controls={`${uid}-p${i}`}
            aria-selected={active === i} tabIndex={active === i ? 0 : -1} onClick={() => setActive(i)}>{t.name}</button>
        ))}
      </div>
      {items.map((t, i) => (
        <div key={t.id} role="tabpanel" id={`${uid}-p${i}`} aria-labelledby={`${uid}-t${i}`} hidden={active !== i} className="tabpanel">
          <div>
            <p className="eyebrow">{t.category}</p>
            <h3 className="tab-title">{t.summary}</h3>
            <ul className="list-lines">{t.features.slice(0, 5).map((f, i) => <li key={`${i}-${f}`}>{f}</li>)}</ul>
            <div className="actions"><Link className="link-arrow" href={t.href}>Explore {t.name}</Link></div>
          </div>
          {t.cover && (
            <div className={`stage ${i % 2 ? "tone-sage" : ""}`}>
              <figure className="frame">
                <div className="frame-bar" aria-hidden="true"><span className="frame-dots"><i /><i /><i /></span><span className="frame-title">{t.name}</span></div>
                <img src={imageUrl(t.cover, 1400)} alt={`${t.name} interface`} width={1600} height={1000} loading="lazy" decoding="async" />
              </figure>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
