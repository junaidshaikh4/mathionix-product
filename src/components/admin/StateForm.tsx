"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/admin/actions";

export function StateForm({ action, submit, children }: { action: (s: FormState, fd: FormData) => Promise<FormState>; submit: string; children: React.ReactNode }) {
  const [state, act, pending] = useActionState(action, null);
  return (
    <form action={act} className="form" aria-busy={pending}>
      {children}
      {state?.error && <p className="err" role="alert">{state.error}</p>}
      <div><button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Working…" : submit}</button></div>
    </form>
  );
}
