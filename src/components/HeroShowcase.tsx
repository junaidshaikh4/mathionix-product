"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { splitFeature } from "@/lib/feature-text";
import { imageUrl } from "@/lib/image-url";

export type ShowcaseItem = {
  id: number; name: string; category: string; summary: string; features: string[]; href: string; demoUrl: string | null;
  /** Real screenshots only: cover first, then the product's gallery. */
  screens: string[];
};

const srcSet = (f: string) => [800, 1200, 1800].map((w) => `${imageUrl(f, w)} ${w}w`).join(", ");
const SIZES = "(max-width: 700px) 92vw, 78vw";

function Win({ file, alt, title, className, eager = false }: { file: string; alt: string; title: string; className: string; eager?: boolean }) {
  return (
    <figure className={`win ${className}`}>
      <div className="frame-bar" aria-hidden="true"><span className="frame-dots"><i /><i /><i /></span><span className="frame-title">{title}</span></div>
      {/* Fixed aspect-ratio box in CSS + width/height attributes: no layout shift while the image loads. */}
      <img src={imageUrl(file, 1200)} srcSet={srcSet(file)} sizes={SIZES} alt={alt} width={1600} height={761}
        loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" />
    </figure>
  );
}

/** Wide product stage with layered real screenshots, a product switcher and a click-through walkthrough (no video exists yet). */
export function HeroShowcase({ items }: { items: ShowcaseItem[] }) {
  const [active, setActive] = useState(0);
  const [shot, setShot] = useState<number | null>(null);
  const uid = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const dlg = useRef<HTMLDialogElement>(null);
  const item = items[active];

  useEffect(() => { if (shot !== null && dlg.current && !dlg.current.open) dlg.current.showModal(); }, [shot]);
  if (!item) return null;

  const [main, side] = item.screens;
  const n = item.screens.length;
  const step = (d: number) => setShot((s) => (s === null ? s : (s + d + n) % n));

  const onTabKey = (e: React.KeyboardEvent) => {
    const last = items.length - 1;
    const next = e.key === "ArrowRight" ? (active + 1) % items.length : e.key === "ArrowLeft" ? (active + last) % items.length : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  };

  return (
    <div>
      {items.length > 1 && (
        <div className="tabs-bar" role="tablist" aria-label="Products" onKeyDown={onTabKey}>
          {items.map((t, i) => (
            <button key={t.id} ref={(el) => { tabs.current[i] = el; }} role="tab" type="button" className="tab" id={`${uid}-t${i}`} aria-controls={`${uid}-p`}
              aria-selected={active === i} tabIndex={active === i ? 0 : -1} onClick={() => setActive(i)}>{t.name}</button>
          ))}
        </div>
      )}

      <div role="tabpanel" id={`${uid}-p`} aria-labelledby={`${uid}-t${active}`}>
        <div className="showcase-stage">
          <div className="showcase-bg" aria-hidden="true" />
          {/* key restarts the entrance animation whenever the product changes */}
          <div className="showcase-wins" key={item.id}>
            {main ? (
              <>
                <Win file={main} alt={`${item.name} workspace`} title={item.name} className="win-main" eager={active === 0} />
                {side && <Win file={side} alt={`${item.name} home screen`} title={item.name} className="win-side" />}
              </>
            ) : (
              // No screenshot uploaded yet: show the real capability list, never an invented interface.
              <figure className="win win-main win-text">
                <div className="frame-bar" aria-hidden="true"><span className="frame-dots"><i /><i /><i /></span><span className="frame-title">{item.name}</span></div>
                <div className="win-text-body">
                  <p className="eyebrow">{item.category}</p>
                  <ul className="tile-list">{item.features.slice(0, 5).map((f, i) => <li key={`${i}-${f}`}><span>{splitFeature(f).title}</span></li>)}</ul>
                </div>
              </figure>
            )}
          </div>
          {n > 0 && (
            <button type="button" className="demo-btn" onClick={() => setShot(0)} aria-haspopup="dialog">
              <span className="demo-icon" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 14 14"><path d="M3 1.5v11l9-5.5z" fill="currentColor" /></svg></span>
              <span className="demo-label"><strong>Product walkthrough</strong><small>{n} {n === 1 ? "screen" : "screens"}</small></span>
            </button>
          )}
        </div>

        <div className="showcase-info" key={`info-${item.id}`}>
          <div>
            <p className="eyebrow">{item.category}</p>
            <h2 className="tab-title">{item.name}</h2>
            <p className="lead" style={{ marginBottom: 0 }}>{item.summary}</p>
          </div>
          <div>
            <ul className="list-lines">{item.features.slice(0, 4).map((f, i) => <li key={`${i}-${f}`}>{splitFeature(f).title}</li>)}</ul>
            <div className="actions">
              <Link className="btn btn-primary" href={item.href}>Explore {item.name}</Link>
              <Link className="btn btn-secondary" href="/contact">Book a Demo</Link>
            </div>
          </div>
        </div>
      </div>

      <dialog ref={dlg} className="gallery" aria-label={`${item.name} walkthrough`} onClose={() => setShot(null)}
        onClick={(e) => { if (e.target === dlg.current) dlg.current?.close(); }}
        onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}>
        {shot !== null && (
          <>
            <div className="gallery-head">
              <p>{item.name} · screen {shot + 1} of {n}</p>
              <button type="button" className="btn btn-secondary" onClick={() => dlg.current?.close()}>Close</button>
            </div>
            <img src={imageUrl(item.screens[shot], 1800)} alt={`${item.name} screen ${shot + 1}`} />
            <div className="gallery-nav">
              {n > 1 && <button type="button" className="btn btn-secondary" onClick={() => step(-1)}>Previous</button>}
              {n > 1 && <button type="button" className="btn btn-secondary" onClick={() => step(1)}>Next</button>}
              {item.demoUrl?.startsWith("https://") && <a className="btn btn-primary" href={item.demoUrl} target="_blank" rel="noopener noreferrer">Open live demo</a>}
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
