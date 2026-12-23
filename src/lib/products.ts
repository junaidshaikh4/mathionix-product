import { one, q, run, tx } from "./db";

export type Status = "draft" | "published" | "archived";
export type Product = {
  id: number; slug: string; name: string; short_description: string; full_description: string;
  category_id: number; category: string; logo: string | null; cover: string | null;
  product_url: string | null; demo_url: string | null; seo_title: string | null; seo_description: string | null;
  status: Status; display_order: number; version: number; created_at: number; updated_at: number;
  features: string[]; benefits: string[]; useCases: string[]; screenshots: { id: number; file: string }[];
  faqs: Faq[];
};
export type Faq = { question: string; answer: string };
export type ProductInput = {
  slug: string; name: string; short_description: string; full_description: string; category_id: number;
  product_url: string | null; demo_url: string | null; seo_title: string | null; seo_description: string | null;
  status: Status; display_order: number; features: string[]; benefits: string[]; useCases: string[]; faqs: Faq[];
};
/** undefined = keep, null = remove, string = new file name */
export type MediaChange = { logo?: string | null; cover?: string | null; addShots: string[]; removeShotIds: number[] };

const BASE = "SELECT p.*, c.name AS category FROM products p JOIN categories c ON c.id = p.category_id";
type Row = Omit<Product, "features" | "benefits" | "useCases" | "screenshots" | "faqs">;

function hydrate(rows: Row[]): Product[] {
  return rows.map((r) => {
    const items = q<{ kind: string; text: string }>("SELECT kind,text FROM product_items WHERE product_id = ? ORDER BY kind, position", r.id);
    const of = (k: string) => items.filter((i) => i.kind === k).map((i) => i.text);
    return { ...r, features: of("feature"), benefits: of("benefit"), useCases: of("use_case"),
      screenshots: q<{ id: number; file: string }>("SELECT id,file FROM product_media WHERE product_id = ? ORDER BY position", r.id),
      faqs: q<Faq>("SELECT question,answer FROM product_faqs WHERE product_id = ? ORDER BY position", r.id) };
  });
}

// Public reads: published only. Every public code path must go through these.
export const getPublishedProducts = () => hydrate(q<Row>(`${BASE} WHERE p.status = 'published' ORDER BY p.display_order, p.id`));
export const getPublishedBySlug = (slug: string) => hydrate(q<Row>(`${BASE} WHERE p.status = 'published' AND p.slug = ?`, slug))[0];

// Admin reads (callers must have authorized).
export const getProductById = (id: number) => hydrate(q<Row>(`${BASE} WHERE p.id = ?`, id))[0];
export const getCategories = () => q<{ id: number; name: string }>("SELECT id,name FROM categories ORDER BY id");

export function listProducts(search: string, page: number, size = 20) {
  const like = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
  const where = "WHERE (p.name LIKE ? ESCAPE '\\' OR p.slug LIKE ? ESCAPE '\\')";
  const total = one<{ n: number }>(`SELECT COUNT(*) AS n FROM products p ${where}`, like, like)!.n;
  const rows = q<Row>(`${BASE} ${where} ORDER BY p.display_order, p.id LIMIT ? OFFSET ?`, like, like, size, (page - 1) * size);
  return { rows, total, pages: Math.max(1, Math.ceil(total / size)) };
}

export function dashboardStats() {
  const c = (s: string) => one<{ n: number }>(`SELECT COUNT(*) AS n FROM products WHERE status ${s}`)!.n;
  return {
    total: c("!= 'archived'"), published: c("= 'published'"), draft: c("= 'draft'"),
    enquiries: one<{ n: number }>("SELECT COUNT(*) AS n FROM enquiries")!.n,
    newEnquiries: one<{ n: number }>("SELECT COUNT(*) AS n FROM enquiries WHERE status = 'new'")!.n,
    recentProducts: q<{ id: number; name: string; status: Status; updated_at: number }>("SELECT id,name,status,updated_at FROM products ORDER BY updated_at DESC LIMIT 5"),
    recentEnquiries: q<{ id: number; name: string; company: string; product: string; created_at: number }>("SELECT id,name,company,product,created_at FROM enquiries ORDER BY id DESC LIMIT 5"),
  };
}

function writeItems(id: number, input: ProductInput) {
  run("DELETE FROM product_items WHERE product_id = ?", id);
  for (const [kind, list] of [["feature", input.features], ["benefit", input.benefits], ["use_case", input.useCases]] as const)
    list.forEach((t, i) => run("INSERT INTO product_items (product_id,kind,text,position) VALUES (?,?,?,?)", id, kind, t, i));
  run("DELETE FROM product_faqs WHERE product_id = ?", id);
  input.faqs.forEach((f, i) => run("INSERT INTO product_faqs (product_id,question,answer,position) VALUES (?,?,?,?)", id, f.question, f.answer, i));
}

/**
 * Creates (no id) or updates (id + expectedVersion) in one transaction.
 * Returns the stored files that are now unreferenced; the caller deletes them after commit.
 */
export function saveProduct(input: ProductInput, media: MediaChange, id?: number, expectedVersion?: number) {
  return tx(() => {
    const now = Date.now();
    const obsolete: (string | null)[] = [];
    let pid = id;
    if (pid === undefined) {
      pid = Number(run(
        "INSERT INTO products (slug,name,short_description,full_description,category_id,product_url,demo_url,seo_title,seo_description,status,display_order,logo,cover,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        input.slug, input.name, input.short_description, input.full_description, input.category_id, input.product_url, input.demo_url,
        input.seo_title, input.seo_description, input.status, input.display_order, media.logo ?? null, media.cover ?? null, now, now).lastInsertRowid);
    } else {
      const cur = one<{ logo: string | null; cover: string | null }>("SELECT logo,cover FROM products WHERE id = ?", pid);
      if (!cur) throw new Error("Product not found.");
      const r = run(
        "UPDATE products SET slug=?,name=?,short_description=?,full_description=?,category_id=?,product_url=?,demo_url=?,seo_title=?,seo_description=?,status=?,display_order=?,logo=?,cover=?,version=version+1,updated_at=? WHERE id=? AND version=?",
        input.slug, input.name, input.short_description, input.full_description, input.category_id, input.product_url, input.demo_url,
        input.seo_title, input.seo_description, input.status, input.display_order,
        media.logo === undefined ? cur.logo : media.logo, media.cover === undefined ? cur.cover : media.cover, now, pid, expectedVersion ?? -1);
      if (r.changes === 0) throw new Error("This product was changed by someone else. Reload and re-apply your edits.");
      if (media.logo !== undefined) obsolete.push(cur.logo);
      if (media.cover !== undefined) obsolete.push(cur.cover);
    }
    writeItems(pid, input);
    for (const sid of media.removeShotIds) {
      const s = one<{ file: string }>("SELECT file FROM product_media WHERE id = ? AND product_id = ?", sid, pid);
      if (s) { obsolete.push(s.file); run("DELETE FROM product_media WHERE id = ?", sid); }
    }
    let pos = one<{ m: number | null }>("SELECT MAX(position) AS m FROM product_media WHERE product_id = ?", pid)?.m ?? -1;
    for (const f of media.addShots) run("INSERT INTO product_media (product_id,file,position) VALUES (?,?,?)", pid, f, ++pos);
    return { id: pid, obsolete };
  });
}

export function setStatus(id: number, status: Status) {
  const r = run("UPDATE products SET status = ?, version = version + 1, updated_at = ? WHERE id = ?", status, Date.now(), id);
  if (r.changes === 0) throw new Error("Product not found.");
}

/** Only archived products can be permanently deleted. Returns files to remove. */
export function deleteProduct(id: number): string[] {
  return tx(() => {
    const p = one<{ status: Status; logo: string | null; cover: string | null }>("SELECT status,logo,cover FROM products WHERE id = ?", id);
    if (!p) throw new Error("Product not found.");
    if (p.status !== "archived") throw new Error("Archive the product before deleting it.");
    const files = q<{ file: string }>("SELECT file FROM product_media WHERE product_id = ?", id).map((m) => m.file);
    run("DELETE FROM products WHERE id = ?", id);
    return [...files, p.logo, p.cover].filter((f): f is string => !!f);
  });
}
