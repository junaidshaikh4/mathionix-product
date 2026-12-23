"use client";

import { useState } from "react";
import { PRODUCTS_OF_INTEREST, contactSchema } from "@/lib/contact-schema";

type Errors = Partial<Record<string, string>>;
type Status = "idle" | "sending" | "sent" | "error";

export function ContactForm({ defaultProduct = "" }: { defaultProduct?: string }) {
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<Status>("idle");
  const [serverError, setServerError] = useState("");
  const [renderedAt] = useState(() => Date.now());

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const values = Object.fromEntries(["name", "email", "company", "phone", "product", "message"].map((k) => [k, String(fd.get(k) ?? "")]));

    const result = contactSchema.safeParse(values);
    if (!result.success) {
      const next: Errors = {};
      for (const i of result.error.issues) next[String(i.path[0])] ??= i.message;
      setErrors(next);
      form.querySelector<HTMLElement>(`[name="${Object.keys(next)[0]}"]`)?.focus();
      return;
    }
    setErrors({});
    setStatus("sending");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...result.data, website: String(fd.get("website") ?? ""), renderedAt }),
      });
      const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !body?.ok) throw new Error(body?.error ?? "Something went wrong.");
      setStatus("sent");
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Something went wrong.");
      setStatus("error");
    }
  }

  if (status === "sent")
    return (
      <div className="notice" role="status">
        <h2>Thank you</h2>
        <p>Your enquiry has been sent. Our team will get back to you shortly.</p>
      </div>
    );

  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-err` : undefined} {...props} />
      {errors[name] && <p id={`${name}-err`} className="err">{errors[name]}</p>}
    </div>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="form" aria-busy={status === "sending"}>
      {field("name", "Full name", { autoComplete: "name", required: true })}
      {field("email", "Business email", { type: "email", autoComplete: "email", required: true })}
      {field("company", "Company name", { autoComplete: "organization", required: true })}
      {field("phone", "Phone number (optional)", { type: "tel", autoComplete: "tel" })}
      <div className="field">
        <label htmlFor="product">Product of interest</label>
        <select id="product" name="product" defaultValue={defaultProduct} required aria-invalid={!!errors.product} aria-describedby={errors.product ? "product-err" : undefined}>
          <option value="" disabled>Select a product</option>
          {PRODUCTS_OF_INTEREST.map((p) => <option key={p}>{p}</option>)}
        </select>
        {errors.product && <p id="product-err" className="err">{errors.product}</p>}
      </div>
      <div className="field">
        <label htmlFor="message">Message</label>
        <textarea id="message" name="message" rows={5} required aria-invalid={!!errors.message} aria-describedby={errors.message ? "message-err" : undefined} />
        {errors.message && <p id="message-err" className="err">{errors.message}</p>}
      </div>
      {/* Honeypot: hidden from people and assistive tech, bots fill it. */}
      <div className="hp" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {status === "error" && <p className="err" role="alert">{serverError}</p>}
      <button type="submit" className="btn btn-primary" disabled={status === "sending"}>
        {status === "sending" ? "Sending…" : "Send enquiry"}
      </button>
    </form>
  );
}
