"use client";

import { useState } from "react";
import type { Block } from "@/lib/products";

type Opt = { value: string; label: string };
/** Repeating title/description rows (optionally with bullets and an image from the product's own screenshots). The server zips the repeated `${kind}_*` fields. */
export function BlockField({ kind, label, hint, initial, images, bullets = false, image = false, max }: {
  kind: string; label: string; hint: string; initial: Block[]; images: Opt[]; bullets?: boolean; image?: boolean; max: number;
}) {
  const [rows, setRows] = useState(() => initial.map((b, i) => ({ id: i, ...b })));
  const [next, setNext] = useState(rows.length);
  return (
    <fieldset className="list-field">
      <legend>{label}</legend>
      <p className="muted">{hint}</p>
      {rows.map((r, i) => (
        <div key={r.id} className="block-row">
          <input name={`${kind}_title`} defaultValue={r.title} maxLength={120} placeholder="Title" aria-label={`${label} ${i + 1} title`} />
          <textarea name={`${kind}_body`} defaultValue={r.body} maxLength={600} rows={2} placeholder="Short explanation" aria-label={`${label} ${i + 1} description`} />
          {bullets && <textarea name={`${kind}_bullets`} defaultValue={r.bullets.join("\n")} rows={3} placeholder="Supporting points, one per line (max 3)" aria-label={`${label} ${i + 1} supporting points`} />}
          {image && (
            <select name={`${kind}_image`} defaultValue={r.image_ref} aria-label={`${label} ${i + 1} image`}>
              <option value="">No image</option>
              {images.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          )}
          <button type="button" className="btn btn-secondary" aria-label={`Remove ${label} ${i + 1}`} onClick={() => setRows(rows.filter((x) => x.id !== r.id))}>Remove</button>
        </div>
      ))}
      {rows.length < max && (
        <button type="button" className="btn btn-secondary" onClick={() => { setRows([...rows, { id: next, kind: kind as Block["kind"], title: "", body: "", bullets: [], image_ref: "" }]); setNext(next + 1); }}>Add {label.toLowerCase()}</button>
      )}
    </fieldset>
  );
}
