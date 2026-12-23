"use client";

import { useActionState, useEffect, useTransition } from "react";
import { saveProductAction } from "@/app/admin/actions";
import { imageUrl } from "@/lib/image-url";
import type { Product } from "@/lib/products";
import { BlockField } from "./BlockField";
import { ImageInput } from "./ImageInput";
import { FaqField } from "./FaqField";
import { ListField } from "./ListField";

type Props = { product?: Product; categories: { id: number; name: string }[] };

export function ProductForm({ product: p, categories }: Props) {
  const [state, action, pending] = useActionState(saveProductAction, null);
  const [, start] = useTransition();
  // Focus the offending field (the browser scrolls it into view) or the error summary.
  useEffect(() => {
    if (!state?.error) return;
    (document.getElementById(state.field ?? "") ?? document.getElementById("form-error"))?.focus();
  }, [state]);
  const blocksOf = (k: string) => (p?.blocks ?? []).filter((b) => b.kind === k);
  const imageOptions = [
    ...(p?.cover ? [{ value: "cover", label: "Cover image" }] : []),
    ...(p?.screenshots ?? []).map((s, i) => ({ value: String(s.id), label: `Screenshot ${i + 1}${s.caption ? ` – ${s.caption.slice(0, 30)}` : ""}` })),
  ];
  const fieldError = (name: string) => state?.field === name && state.error ? <p className="err" id={`${name}-err`}>{state.error}</p> : null;
  const text = (name: string, label: string, value = "", extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="field"><label htmlFor={name}>{label}</label><input id={name} name={name} defaultValue={value} aria-invalid={state?.field === name} aria-describedby={state?.field === name ? `${name}-err` : undefined} {...extra} />{fieldError(name)}</div>
  );
  return (
    // onSubmit + transition instead of the form action prop: React would otherwise reset every field after each save.
    <form onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); start(() => action(fd)); }} className="form admin-form" aria-busy={pending}>
      <p className="muted req-note"><span aria-hidden="true">*</span> Required field</p>
      {p && <><input type="hidden" name="id" value={p.id} /><input type="hidden" name="version" value={p.version} /><input type="hidden" name="existing_shots" value={p.screenshots.length} /></>}
      <div className="form-grid">
        {text("name", "Product name", p?.name, { required: true, maxLength: 120 })}
        {text("slug", "Slug (URL)", p?.slug, { required: true, maxLength: 80, pattern: "[a-z0-9]+(-[a-z0-9]+)*" })}
      </div>
      {text("headline", "Page headline (optional, defaults to the product name)", p?.headline ?? "", { maxLength: 160 })}
      <div className="field"><label htmlFor="short_description">Short description</label><textarea id="short_description" name="short_description" rows={2} maxLength={300} required defaultValue={p?.short_description} aria-invalid={state?.field === "short_description"} aria-describedby={state?.field === "short_description" ? "short_description-err" : undefined} />{fieldError("short_description")}</div>
      <div className="field"><label htmlFor="full_description">Full description (blank line starts a new paragraph)</label><textarea id="full_description" name="full_description" rows={8} maxLength={10000} defaultValue={p?.full_description} /></div>
      <div className="form-grid">
        <div className="field"><label htmlFor="category_id">Category</label>
          <select id="category_id" name="category_id" defaultValue={p?.category_id ?? categories[0]?.id}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div className="field"><label htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={p?.status ?? "draft"}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></div>
        {text("display_order", "Display order", String(p?.display_order ?? 0), { type: "number", min: 0, max: 9999 })}
      </div>

      <div key={p?.version ?? "new"}>
      <h2>Media</h2>
      <div className="form-grid">
        <div>
          {p?.logo && <div className="current"><img src={imageUrl(p.logo, 128)} alt="Current logo" width={64} height={64} /><label><input type="checkbox" name="remove_logo" /> Remove logo</label></div>}
          <ImageInput name="logo" label={p?.logo ? "Replace logo" : "Logo"} />
        </div>
        <div>
          {p?.cover && <div className="current"><img src={imageUrl(p.cover, 320)} alt="Current cover" width={160} height={100} /><label><input type="checkbox" name="remove_cover" /> Remove cover</label></div>}
          <ImageInput name="cover" label={p?.cover ? "Replace cover image" : "Cover image"} />
        </div>
      </div>
      {p && p.screenshots.length > 0 && (
        <fieldset><legend>Current screenshots</legend>
          <div className="thumbs">{p.screenshots.map((s, i) => (
            <label key={s.id} className="thumb"><img src={imageUrl(s.file, 280)} alt={`Screenshot ${i + 1}`} /><input name={`caption_${s.id}`} defaultValue={s.caption} maxLength={200} placeholder="Tab title: short description" aria-label={`Caption for screenshot ${i + 1}`} /><span><input type="checkbox" name="remove_shot" value={s.id} /> Remove</span></label>
          ))}</div>
        </fieldset>
      )}
      <ImageInput name="shots" label="Add screenshots (JPG, PNG or WebP, max 5 MB each)" multiple />
      </div>

      <h2>Content</h2>
      <p className="muted">Features, benefits and the list below can be written as <code>Title: description</code>.</p>
      <ListField name="features" label="Key feature" initial={p?.features ?? []} />
      <ListField name="benefits" label="Benefit" initial={p?.benefits ?? []} />
      <ListField name="useCases" label="Use case" initial={p?.useCases ?? []} />
      <FaqField initial={p?.faqs ?? []} />

      <h2>Page sections</h2>
      <p className="muted">Each section appears on the product page only when it has content. Images are chosen from this product&apos;s own screenshots, so upload screenshots first and save.</p>
      <BlockField kind="problem" label="Problem" hint="Business problems the product addresses (3–4 works best)." initial={blocksOf("problem")} images={imageOptions} max={6} />
      <BlockField kind="feature" label="Feature section" hint="One visual section per feature: title, explanation, up to 3 points and a screenshot. Only list features that exist." initial={blocksOf("feature")} images={imageOptions} bullets image max={12} />
      <BlockField kind="step" label="Workflow step" hint="How a person uses the product, step by step." initial={blocksOf("step")} images={imageOptions} image max={8} />
      <BlockField kind="integration" label="Integration" hint="Real integrations and compatibility only. Leave empty to hide the section." initial={blocksOf("integration")} images={imageOptions} max={12} />

      <h2>Links and SEO</h2>
      <div className="form-grid">
        {text("product_url", "Product URL (https://… or /path)", p?.product_url ?? "", { maxLength: 300 })}
        {text("demo_url", "Demo URL (https://… or /path)", p?.demo_url ?? "", { maxLength: 300 })}
        {text("seo_title", "SEO title", p?.seo_title ?? "", { maxLength: 70 })}
        {text("seo_description", "SEO description", p?.seo_description ?? "", { maxLength: 170 })}
      </div>
      <h2>Call-to-action buttons</h2>
      <p className="muted">Optional overrides. Defaults: &quot;Explore Product&quot; and &quot;Request a Demo&quot; (to /contact).</p>
      <div className="form-grid">
        {text("cta_primary_label", "Primary button label", p?.cta_primary_label ?? "", { maxLength: 40 })}
        {text("cta_primary_href", "Primary button link (https://… or /path)", p?.cta_primary_href ?? "", { maxLength: 300 })}
        {text("cta_secondary_label", "Secondary button label", p?.cta_secondary_label ?? "", { maxLength: 40 })}
        {text("cta_secondary_href", "Secondary button link (https://… or /path)", p?.cta_secondary_href ?? "", { maxLength: 300 })}
      </div>
      {state?.error && <p className="err" role="alert" id="form-error" tabIndex={-1}>{state.error}</p>}
      <div className="actions">
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save product"}</button>
        {state?.ok && !pending && <span className="saved" role="status">✓ {state.ok}</span>}
      </div>
    </form>
  );
}
