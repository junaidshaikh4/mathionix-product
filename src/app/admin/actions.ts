"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ROLES, adminByToken, createAdmin, destroySession, login, resetPassword, setRoleActive, type Role } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { CONTENT_FIELDS, isSafeLink, saveContent, validateContent } from "@/lib/content";
import { STATUSES, updateEnquiry, type EnquiryStatus } from "@/lib/enquiries";
import { BLOCK_KINDS, deleteProduct, saveProduct, setStatus, type MediaChange } from "@/lib/products";
import { rateLimited } from "@/lib/rate-limit";
import { clearSessionCookie, readSessionToken, requireAdmin, setSessionCookie } from "@/lib/session";
import { removeFiles, storeImage } from "@/lib/uploads";

export type FormState = { error?: string; field?: string; ok?: string } | null;

/** Known app errors are shown as-is; database/library errors are logged and replaced with a generic message. */
function userMessage(e: unknown): string {
  const msg = e instanceof Error ? e.message : "";
  if ((e as { code?: string })?.code === "23505" || msg.includes("UNIQUE")) return "That value is already in use (slug or email).";
  if (e instanceof Error && !("code" in e) && msg) return msg;
  console.error("admin action failed", e);
  return "Something went wrong. Please try again.";
}
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const done = () => revalidatePath("/", "layout");

// ---- auth ----
export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (await rateLimited(`login:${ip}`, 10, 15 * 60_000)) return { error: "Too many attempts. Try again later." };
  const email = str(fd, "email").trim();
  const token = await login(email, str(fd, "password"));
  if (!token) return { error: "Invalid email or password, or the account is temporarily locked." };
  await setSessionCookie(token);
  const admin = (await adminByToken(token))!;
  await audit(admin.id, "login");
  redirect("/admin");
}

export async function logoutAction() {
  const a = await requireAdmin();
  const t = await readSessionToken();
  if (t) await destroySession(t);
  await clearSessionCookie();
  await audit(a.id, "logout");
  redirect("/admin/login");
}

// ---- products ----
const list = z.array(z.string().trim().max(200)).transform((l) => l.filter(Boolean)).pipe(z.array(z.string()).max(20));
const link = z.string().trim().max(300).refine(isSafeLink, "Links must start with / or https://").transform((v) => v || null);
const productSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug: lowercase letters, numbers and hyphens").max(80),
  short_description: z.string().trim().min(1, "Short description is required").max(300),
  full_description: z.string().trim().max(10000),
  category_id: z.coerce.number().int().positive("Select a category"),
  product_url: link, demo_url: link,
  seo_title: z.string().trim().max(70).transform((v) => v || null),
  seo_description: z.string().trim().max(170).transform((v) => v || null),
  status: z.enum(["draft", "published", "archived"]),
  display_order: z.coerce.number().int().min(0).max(9999),
  features: list, benefits: list, useCases: list,
  faqs: z.array(z.object({ question: z.string().trim().min(1).max(200), answer: z.string().trim().min(1).max(1000) })).max(15),
  headline: z.string().trim().max(160).transform((v) => v || null),
  cta_primary_label: z.string().trim().max(40).transform((v) => v || null), cta_primary_href: link,
  cta_secondary_label: z.string().trim().max(40).transform((v) => v || null), cta_secondary_href: link,
  blocks: z.array(z.object({
    kind: z.enum(BLOCK_KINDS),
    title: z.string().trim().min(1, "Every feature, step, problem and integration needs a title").max(120),
    body: z.string().trim().max(600),
    bullets: z.array(z.string().trim().max(160, "Each supporting point must be under 160 characters")).max(3, "Use at most 3 supporting points per feature section"),
    image_ref: z.string().regex(/^(|cover|\d+)$/),
  })).max(40, "Too many page sections"),
  captions: z.record(z.string(), z.string().trim().max(200)),
});
const MAX_SHOTS = 12;

/** Reads the repeated `${kind}_title/_body/_bullets/_image` fields into blocks; fully blank rows are dropped. */
function blocksFrom(fd: FormData) {
  return BLOCK_KINDS.flatMap((kind) => {
    const g = (s: string) => fd.getAll(`${kind}_${s}`).map(String);
    const [titles, bodies, bullets, images] = [g("title"), g("body"), g("bullets"), g("image")];
    return titles.map((title, i) => ({
      kind, title, body: bodies[i] ?? "", bullets: (bullets[i] ?? "").split("\n").map((b) => b.trim()).filter(Boolean), image_ref: images[i] ?? "",
    })).filter((b) => b.title.trim() || b.body.trim() || b.bullets.length);
  });
}
const captionsFrom = (fd: FormData) => Object.fromEntries([...fd.keys()].filter((k) => /^caption_\d+$/.test(k)).map((k) => [k.slice(8), str(fd, k)]));

/** Zips the repeated faq_q / faq_a fields; rows where both are blank are dropped, half-filled rows fail validation. */
function faqPairs(fd: FormData) {
  const qs = fd.getAll("faq_q").map(String);
  const as = fd.getAll("faq_a").map(String);
  return qs.map((question, i) => ({ question, answer: as[i] ?? "" })).filter((f) => f.question.trim() || f.answer.trim());
}

export async function saveProductAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin("content");
  const id = fd.get("id") ? Number(fd.get("id")) : undefined;
  const parsed = productSchema.safeParse({
    ...Object.fromEntries(["name", "slug", "short_description", "full_description", "category_id", "product_url", "demo_url", "seo_title", "seo_description", "status", "display_order", "headline", "cta_primary_label", "cta_primary_href", "cta_secondary_label", "cta_secondary_href"].map((k) => [k, str(fd, k)])),
    features: fd.getAll("features").map(String), benefits: fd.getAll("benefits").map(String), useCases: fd.getAll("useCases").map(String),
    faqs: faqPairs(fd), blocks: blocksFrom(fd), captions: captionsFrom(fd),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0], field = String(issue.path[0]);
    return { error: field === "faqs" ? "Each FAQ needs both a question and an answer." : issue.message, field };
  }

  const stored: string[] = [];
  let savedId: number;
  try {
    const media: MediaChange = { addShots: [], removeShotIds: fd.getAll("remove_shot").map(Number).filter(Number.isInteger) };
    for (const k of ["logo", "cover"] as const) {
      const f = fd.get(k);
      if (f instanceof File && f.size > 0) { media[k] = await storeImage(f); stored.push(media[k]!); }
      else if (fd.get(`remove_${k}`)) media[k] = null;
    }
    const shots = fd.getAll("shots").filter((f): f is File => f instanceof File && f.size > 0);
    if (Number(fd.get("existing_shots") ?? 0) - media.removeShotIds.length + shots.length > MAX_SHOTS) throw new Error(`At most ${MAX_SHOTS} screenshots.`);
    for (const f of shots) { const n = await storeImage(f); stored.push(n); media.addShots.push(n); }

    const r = await saveProduct({ ...parsed.data, captions: Object.fromEntries(Object.entries(parsed.data.captions).map(([k, v]) => [Number(k), v])) }, media, id, Number(fd.get("version")));
    await audit(admin.id, id ? "product.update" : "product.create", `${parsed.data.slug} (${parsed.data.status})`);
    await removeFiles(r.obsolete);
    savedId = r.id;
  } catch (e) {
    await removeFiles(stored); // no orphaned files when the save fails
    const msg = userMessage(e);
    return { error: msg, field: msg.startsWith("That value is already in use") ? "slug" : undefined };
  }
  done();
  // Editing stays on the page (no jump to the top); creating moves to the new product's edit page.
  if (id) return { ok: "Product saved." };
  redirect(`/admin/products/${savedId}?msg=saved`);
}

export async function setStatusAction(fd: FormData) {
  const admin = await requireAdmin("content");
  const id = Number(fd.get("id"));
  const status = z.enum(["draft", "published", "archived"]).parse(fd.get("status"));
  await setStatus(id, status);
  await audit(admin.id, `product.${status}`, `#${id}`);
  done();
  redirect(`/admin/products/${id}?msg=${status}`);
}

export async function deleteProductAction(fd: FormData) {
  const admin = await requireAdmin("content");
  const id = Number(fd.get("id"));
  let files: string[];
  try {
    files = await deleteProduct(id);
  } catch (e) {
    redirect(`/admin/products/${id}?msg=error`);
  }
  await removeFiles(files);
  await audit(admin.id, "product.delete", `#${id}`);
  done();
  redirect("/admin/products?msg=deleted");
}

// ---- site content ----
export async function saveContentAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin("content");
  const { values, errors } = validateContent(Object.fromEntries(CONTENT_FIELDS.map((f) => [f.key, str(fd, f.key)])));
  const first = Object.entries(errors)[0];
  if (first) return { error: `${CONTENT_FIELDS.find((f) => f.key === first[0])!.label}: ${first[1]}` };
  await saveContent(values);
  await audit(admin.id, "content.update");
  done();
  redirect("/admin/content?msg=saved");
}

// ---- enquiries ----
export async function updateEnquiryAction(fd: FormData) {
  const admin = await requireAdmin("enquiries");
  const id = Number(fd.get("id"));
  const status = str(fd, "status") as EnquiryStatus;
  if (!STATUSES.includes(status)) throw new Error("Invalid status.");
  await updateEnquiry(id, status, str(fd, "notes"));
  await audit(admin.id, "enquiry.update", `#${id} → ${status}`);
  redirect(`/admin/enquiries/${id}?msg=saved`);
}

// ---- admin users ----
const userSchema = z.object({ email: z.string().trim().toLowerCase().email().max(254), name: z.string().trim().min(1).max(100), role: z.enum(ROLES), password: z.string() });

export async function createUserAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin("users");
  const p = userSchema.safeParse(Object.fromEntries(["email", "name", "role", "password"].map((k) => [k, str(fd, k)])));
  if (!p.success) return { error: "Check the name, email and role." };
  try {
    await createAdmin(p.data.email, p.data.name, p.data.role, p.data.password);
  } catch (e) {
    return { error: userMessage(e) };
  }
  await audit(admin.id, "user.create", `${p.data.email} (${p.data.role})`);
  redirect("/admin/users?msg=saved");
}

export async function updateUserAction(fd: FormData) {
  const admin = await requireAdmin("users");
  const id = Number(fd.get("id"));
  const role = z.enum(ROLES).parse(fd.get("role")) as Role;
  const active = fd.get("active") === "on";
  if (id === admin.id && (!active || role !== admin.role)) redirect("/admin/users?msg=self");
  try {
    await setRoleActive(id, role, active);
    const pw = str(fd, "password");
    if (pw) await resetPassword(id, pw);
  } catch (e) {
    redirect(`/admin/users?msg=${userMessage(e).startsWith("At least") ? "last_super" : "error"}`);
  }
  await audit(admin.id, "user.update", `#${id} role=${role} active=${active}${str(fd, "password") ? " password-reset" : ""}`);
  redirect("/admin/users?msg=saved");
}
