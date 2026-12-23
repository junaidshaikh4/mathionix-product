"use client";

import { useState } from "react";
import { imageUrl } from "@/lib/image-url";

/** One large window on the showcase stage, with a thumbnail per real screen of the product. */
export function ScreenGallery({ name, screens }: { name: string; screens: string[] }) {
  const [i, setI] = useState(0);
  if (screens.length === 0) return null;
  const cur = screens[i];
  return (
    <div className="gallery-block">
      <div className="showcase-stage">
        <div className="showcase-bg" aria-hidden="true" />
        <div className="showcase-wins" key={cur}>
          <figure className="win win-main win-wide">
            <div className="frame-bar" aria-hidden="true"><span className="frame-dots"><i /><i /><i /></span><span className="frame-title">{name}</span></div>
            <img src={imageUrl(cur, 1600)} srcSet={[800, 1200, 1800].map((w) => `${imageUrl(cur, w)} ${w}w`).join(", ")} sizes="(max-width: 700px) 92vw, 88vw"
              alt={`${name} screen ${i + 1} of ${screens.length}`} width={1600} height={761} loading={i === 0 ? "eager" : "lazy"} fetchPriority={i === 0 ? "high" : undefined} decoding="async" />
          </figure>
        </div>
      </div>
      {screens.length > 1 && (
        <div className="shot-thumbs" role="group" aria-label={`${name} screens`}>
          {screens.map((s, n) => (
            <button key={`${n}-${s}`} type="button" className="shot-thumb" aria-label={`Show screen ${n + 1} of ${screens.length}`} aria-current={n === i} onClick={() => setI(n)}>
              <img src={imageUrl(s, 320)} alt="" width={320} height={180} loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
