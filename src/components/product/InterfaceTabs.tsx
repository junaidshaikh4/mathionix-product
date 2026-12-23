"use client";

import { useId, useRef, useState } from "react";
import { splitFeature } from "@/lib/feature-text";
import { imageUrl } from "@/lib/image-url";

export type Screen = { file: string; caption: string };

/** Tabbed real screenshots. Captions are written "Tab title: short description" in the admin. WAI-ARIA tabs with arrow/Home/End keys. */
export function InterfaceTabs({ name, screens }: { name: string; screens: Screen[] }) {
  const [active, setActive] = useState(0);
  const uid = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  if (screens.length === 0) return null;
  const items = screens.map((s, i) => ({ ...s, ...(s.caption ? splitFeature(s.caption) : { title: i === 0 ? "Overview" : `Screen ${i + 1}`, desc: "" }) }));
  const cur = items[active];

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
      {items.length > 1 && (
        <div className="tabs-bar iface-tabs" role="tablist" aria-label={`${name} screens`} onKeyDown={onKey}>
          {items.map((t, i) => (
            <button key={`${i}-${t.file}`} ref={(el) => { refs.current[i] = el; }} role="tab" type="button" className="tab" id={`${uid}-t${i}`} aria-controls={`${uid}-p`}
              aria-selected={active === i} tabIndex={active === i ? 0 : -1} onClick={() => setActive(i)}>{t.title}</button>
          ))}
        </div>
      )}
      <div role="tabpanel" id={`${uid}-p`} aria-labelledby={`${uid}-t${active}`} className="iface-panel" key={cur.file}>
        <div className="stage iface-stage">
          <figure className="frame">
            <div className="frame-bar" aria-hidden="true"><span className="frame-dots"><i /><i /><i /></span><span className="frame-title">{name}</span></div>
            <img src={imageUrl(cur.file, 1600)} alt={`${name}: ${cur.title}`} width={1600} height={761} loading={active === 0 ? "eager" : "lazy"} decoding="async" />
          </figure>
        </div>
        {cur.desc && <p className="iface-caption"><strong>{cur.title}.</strong> {cur.desc}</p>}
      </div>
    </div>
  );
}
