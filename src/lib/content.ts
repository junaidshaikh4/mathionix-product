import { q, tx } from "./db";

export type Field = { key: string; label: string; kind: "text" | "textarea" | "link"; max: number; group: string };

export const CONTENT_FIELDS: Field[] = [
  { key: "hero_title", label: "Hero title", kind: "text", max: 140, group: "Homepage" },
  { key: "hero_body", label: "Hero description", kind: "textarea", max: 400, group: "Homepage" },
  { key: "cta_primary_text", label: "Primary CTA text", kind: "text", max: 40, group: "Homepage" },
  { key: "cta_primary_href", label: "Primary CTA link", kind: "link", max: 200, group: "Homepage" },
  { key: "cta_secondary_text", label: "Secondary CTA text", kind: "text", max: 40, group: "Homepage" },
  { key: "cta_secondary_href", label: "Secondary CTA link", kind: "link", max: 200, group: "Homepage" },
  { key: "company_intro", label: "Company introduction", kind: "textarea", max: 600, group: "Company" },
  { key: "about_intro", label: "About page introduction", kind: "textarea", max: 600, group: "Company" },
  { key: "about_mission", label: "Mission", kind: "textarea", max: 600, group: "Company" },
  { key: "about_vision", label: "Vision", kind: "textarea", max: 600, group: "Company" },
  { key: "contact_email", label: "Contact email", kind: "text", max: 120, group: "Contact and footer" },
  { key: "contact_phone", label: "Contact phone", kind: "text", max: 40, group: "Contact and footer" },
  { key: "contact_address", label: "Address", kind: "text", max: 200, group: "Contact and footer" },
  { key: "footer_text", label: "Footer description", kind: "textarea", max: 240, group: "Contact and footer" },
  { key: "social_linkedin", label: "LinkedIn URL", kind: "link", max: 200, group: "Social links" },
  { key: "social_x", label: "X (Twitter) URL", kind: "link", max: 200, group: "Social links" },
  { key: "social_github", label: "GitHub URL", kind: "link", max: 200, group: "Social links" },
  { key: "seo_title", label: "Homepage SEO title", kind: "text", max: 70, group: "SEO" },
  { key: "seo_description", label: "Homepage SEO description", kind: "textarea", max: 170, group: "SEO" },
];

export const DEFAULTS: Record<string, string> = {
  hero_title: "Powering better businesses through intelligent technology.",
  hero_body: "A CRM platform and an AI application, built to help organizations operate more efficiently.",
  cta_primary_text: "Explore Our Products", cta_primary_href: "/products",
  cta_secondary_text: "Talk to Our Team", cta_secondary_href: "/contact",
  company_intro: "Mathionix builds useful technology for businesses, developed with a focus on quality, security and long-term maintainability.",
  about_intro: "We build practical software for businesses, with an engineering approach centred on quality, security and maintainability.",
  about_mission: "", about_vision: "",
  contact_email: "hello@example.com", contact_phone: "", contact_address: "",
  footer_text: "Practical business software and intelligent applications.",
  social_linkedin: "", social_x: "", social_github: "",
  seo_title: "Mathionix — CRM and AI software for business",
  seo_description: "Practical business software and intelligent applications that help organizations operate more efficiently.",
};

/** Links may only be site-relative or https, so stored content can never become a javascript: URL. */
export const isSafeLink = (v: string) => v === "" || (/^\/(?!\/)/.test(v) && !/\s/.test(v)) || /^https:\/\/[^\s]+$/.test(v);

export function validateContent(input: Record<string, string>): { values: Record<string, string>; errors: Record<string, string> } {
  const values: Record<string, string> = {};
  const errors: Record<string, string> = {};
  for (const f of CONTENT_FIELDS) {
    const v = (input[f.key] ?? "").trim();
    values[f.key] = v;
    if (v.length > f.max) errors[f.key] = `Maximum ${f.max} characters.`;
    else if (f.kind === "link" && !isSafeLink(v)) errors[f.key] = "Use a path starting with / or an https:// URL.";
  }
  return { values, errors };
}

export async function getContent(): Promise<Record<string, string>> {
  const stored = Object.fromEntries((await q<{ key: string; value: string }>("SELECT key,value FROM site_content")).map((r) => [r.key, r.value]));
  return { ...DEFAULTS, ...stored };
}

export function saveContent(values: Record<string, string>) {
  return tx(async (db) => {
    for (const f of CONTENT_FIELDS) await db.run("INSERT INTO site_content (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", f.key, values[f.key] ?? "");
  });
}
