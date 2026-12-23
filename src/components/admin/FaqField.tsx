"use client";

import { useState } from "react";
import type { Faq } from "@/lib/products";

/** Dynamic question/answer pairs; the server zips the repeated faq_q / faq_a fields. */
export function FaqField({ initial }: { initial: Faq[] }) {
  const [rows, setRows] = useState(() => initial.map((f, i) => ({ id: i, ...f })));
  const [next, setNext] = useState(rows.length);
  return (
    <fieldset className="list-field">
      <legend>FAQ</legend>
      {rows.map((r, i) => (
        <div key={r.id} className="faq-row">
          <input name="faq_q" defaultValue={r.question} maxLength={200} placeholder="Question" aria-label={`FAQ question ${i + 1}`} />
          <textarea name="faq_a" defaultValue={r.answer} maxLength={1000} rows={2} placeholder="Answer" aria-label={`FAQ answer ${i + 1}`} />
          <button type="button" className="btn btn-secondary" aria-label={`Remove FAQ ${i + 1}`} onClick={() => setRows(rows.filter((x) => x.id !== r.id))}>Remove</button>
        </div>
      ))}
      <button type="button" className="btn btn-secondary" onClick={() => { setRows([...rows, { id: next, question: "", answer: "" }]); setNext(next + 1); }}>Add FAQ</button>
    </fieldset>
  );
}
