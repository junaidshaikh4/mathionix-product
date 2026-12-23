"use client";

import { useState } from "react";

/** Two-step button: first click asks, second click submits the surrounding form. */
export function ConfirmButton({ label, confirmLabel = "Confirm", danger = false }: { label: string; confirmLabel?: string; danger?: boolean }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" className="btn btn-secondary" onClick={() => setAsking(true)}>{label}</button>;
  return (
    <span className="confirm" role="group" aria-label={`Confirm: ${label}`}>
      <button type="submit" className={`btn ${danger ? "btn-danger" : "btn-primary"}`}>{confirmLabel}</button>
      <button type="button" className="btn btn-secondary" onClick={() => setAsking(false)}>Cancel</button>
    </span>
  );
}
