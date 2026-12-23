"use client";

import { useState } from "react";

/** Dynamic list of text inputs sharing one form field name (read with FormData.getAll). */
export function ListField({ name, label, initial }: { name: string; label: string; initial: string[] }) {
  const [rows, setRows] = useState(() => (initial.length ? initial : [""]).map((v, i) => ({ id: i, v })));
  const [next, setNext] = useState(rows.length);
  return (
    <fieldset className="list-field">
      <legend>{label}</legend>
      {rows.map((r, i) => (
        <div key={r.id} className="list-row">
          <input name={name} defaultValue={r.v} maxLength={200} aria-label={`${label} ${i + 1}`} />
          <button type="button" className="btn btn-secondary" aria-label={`Remove ${label} ${i + 1}`} onClick={() => setRows(rows.filter((x) => x.id !== r.id))}>Remove</button>
        </div>
      ))}
      <button type="button" className="btn btn-secondary" onClick={() => { setRows([...rows, { id: next, v: "" }]); setNext(next + 1); }}>Add {label.toLowerCase()}</button>
    </fieldset>
  );
}
