import { type Db, one, q, run, tx } from "./db";

export type Status = "draft" | "published" | "archived";
export type Faq = { question: string; answer: string };
export const BLOCK_KINDS = ["feature", "step", "problem", "integration"] as const;
export type BlockKind = (typeof BLOCK_KINDS)[number];
/** Editorial content block. image_ref is "" (none), "cover" or the id of one of the product's screenshots. */
export type Block = { kind: BlockKind; title: string; body: string; bullets: string[]; image_ref: string };
export type Product = {
  id: number; slug: string; name: string; short_description: string; full_description: string;
  category_id: number; category: string; logo: string | null; cover: string | null;
  product_url: string | null; demo_url: string | null; seo_title: string | null; seo_description: string | null;
  headline: string | null; cta_primary_label: string | null; cta_primary_href: string | null; cta_secondary_label: string | null; cta_secondary_href: string | null;
  status: Status; display_order: number; version: number; created_at: number; updated_at: number;
  features: string[]; benefits: string[]; useCases: string[]; screenshots: { id: number; file: string; caption: string }[];
  faqs: Faq[]; blocks: Block[];
};
export type ProductInput = {
  slug: string; name: string; short_description: string; full_description: string; category_id: number;
  product_url: string | null; demo_url: string | null; seo_title: string | null; seo_description: string | null;
  headline: string | null; cta_primary_label: string | null; cta_primary_href: string | null; cta_secondary_label: string | null; cta_secondary_href: string | null;
  status: Status; display_order: number; features: string[]; benefits: string[]; useCases: string[]; faqs: Faq[];
  blocks: Block[]; captions: Record<number, string>;
};
/** undefined = keep, null = remove, string = new image URL */
export type MediaChange = { logo?: string | null; cover?: string | null; addShots: string[]; removeShotIds: number[] };

const BASE = "SELECT p.*, c.name AS category FROM products p JOIN categories c ON c.id = p.category_id";
type Row = Omit<Product, "features" | "benefits" | "useCases" | "screenshots" | "faqs" | "blocks">;

/** Loads children for all rows with one query per table (not per product). */
async function hydrate(rows: Row[]): Promise<Product[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const marks = ids.map(() => "?").join(",");
  const [items, shots, faqs, blocks] = await Promise.all([
    q<{ product_id: number; kind: string; text: string }>(`SELECT product_id,kind,text FROM product_items WHERE product_id IN (${marks}) ORDER BY position`, ...ids),
    q<{ product_id: number; id: number; file: string; caption: string }>(`SELECT product_id,id,file,caption FROM product_media WHERE product_id IN (${marks}) ORDER BY position`, ...ids),
    q<{ product_id: number; question: string; answer: string }>(`SELECT product_id,question,answer FROM product_faqs WHERE product_id IN (${marks}) ORDER BY position`, ...ids),
    q<{ product_id: number; kind: BlockKind; title: string; body: string; bullets: string; image_ref: string }>(`SELECT product_id,kind,title,body,bullets,image_ref FROM product_blocks WHERE product_id IN (${marks}) ORDER BY position`, ...ids),
  ]);
  return rows.map((r) => {
    const of = (k: string) => items.filter((i) => i.product_id === r.id && i.kind === k).map((i) => i.text);
    return {
      ...r, features: of("feature"), benefits: of("benefit"), useCases: of("use_case"),
      screenshots: shots.filter((s) => s.product_id === r.id).map((s) => ({ id: s.id, file: s.file, caption: s.caption })),
      faqs: faqs.filter((f) => f.product_id === r.id).map((f) => ({ question: f.question, answer: f.answer })),
      blocks: blocks.filter((b) => b.product_id === r.id).map((b) => ({ kind: b.kind, title: b.title, body: b.body, bullets: b.bullets.split("\n").filter(Boolean), image_ref: b.image_ref })),
    };
  });
}

// Public reads: published only. Every public code path must go through these.
export async function getPublishedProducts() {
  return hydrate(await q<Row>(`${BASE} WHERE p.status = 'published' ORDER BY p.display_order, p.id`));
}
export async function getPublishedBySlug(slug: string) {
  return (await hydrate(await q<Row>(`${BASE} WHERE p.status = 'published' AND p.slug = ?`, slug)))[0];
}

// Admin reads (callers must have authorized).
export async function getProductById(id: number) {
  return (await hydrate(await q<Row>(`${BASE} WHERE p.id = ?`, id)))[0];
}
export const getCategories = () => q<{ id: number; name: string }>("SELECT id,name FROM categories ORDER BY id");

export async function listProducts(search: string, page: number, size = 20) {
  const like = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
  const where = "WHERE (p.name ILIKE ? ESCAPE '\\' OR p.slug ILIKE ? ESCAPE '\\')";
  const total = (await one<{ n: number }>(`SELECT COUNT(*) AS n FROM products p ${where}`, like, like))!.n;
  const rows = await q<Row>(`${BASE} ${where} ORDER BY p.display_order, p.id LIMIT ? OFFSET ?`, like, like, size, (page - 1) * size);
  return { rows, total, pages: Math.max(1, Math.ceil(total / size)) };
}

export async function dashboardStats() {
  const c = async (s: string) => (await one<{ n: number }>(`SELECT COUNT(*) AS n FROM products WHERE status ${s}`))!.n;
  const [total, published, draft, enquiries, newEnquiries, recentProducts, recentEnquiries] = await Promise.all([
    c("!= 'archived'"), c("= 'published'"), c("= 'draft'"),
    one<{ n: number }>("SELECT COUNT(*) AS n FROM enquiries").then((r) => r!.n),
    one<{ n: number }>("SELECT COUNT(*) AS n FROM enquiries WHERE status = 'new'").then((r) => r!.n),
    q<{ id: number; name: string; status: Status; updated_at: number }>("SELECT id,name,status,updated_at FROM products ORDER BY updated_at DESC LIMIT 5"),
    q<{ id: number; name: string; company: string; product: string; created_at: number }>("SELECT id,name,company,product,created_at FROM enquiries ORDER BY id DESC LIMIT 5"),
  ]);
  return { total, published, draft, enquiries, newEnquiries, recentProducts, recentEnquiries };
}

async function writeItems(db: Db, id: number, input: ProductInput) {
  await db.run("DELETE FROM product_items WHERE product_id = ?", id);
  for (const [kind, list] of [["feature", input.features], ["benefit", input.benefits], ["use_case", input.useCases]] as const)
    for (const [i, t] of list.entries()) await db.run("INSERT INTO product_items (product_id,kind,text,position) VALUES (?,?,?,?)", id, kind, t, i);
  await db.run("DELETE FROM product_faqs WHERE product_id = ?", id);
  for (const [i, f] of input.faqs.entries()) await db.run("INSERT INTO product_faqs (product_id,question,answer,position) VALUES (?,?,?,?)", id, f.question, f.answer, i);
  await db.run("DELETE FROM product_blocks WHERE product_id = ?", id);
  for (const [i, b] of input.blocks.entries())
    await db.run("INSERT INTO product_blocks (product_id,kind,title,body,bullets,image_ref,position) VALUES (?,?,?,?,?,?,?)", id, b.kind, b.title, b.body, b.bullets.join("\n"), b.image_ref, i);
  for (const [mid, caption] of Object.entries(input.captions)) await db.run("UPDATE product_media SET caption = ? WHERE id = ? AND product_id = ?", caption, Number(mid), id);
}

/**
 * Creates (no id) or updates (id + expectedVersion) in one transaction.
 * Returns the stored images that are now unreferenced; the caller deletes them after commit.
 */
export function saveProduct(input: ProductInput, media: MediaChange, id?: number, expectedVersion?: number) {
  return tx(async (db) => {
    const now = Date.now();
    const obsolete: (string | null)[] = [];
    let pid = id;
    if (pid === undefined) {
      pid = await db.insert(
        "INSERT INTO products (slug,name,short_description,full_description,category_id,product_url,demo_url,seo_title,seo_description,status,display_order,logo,cover,created_at,updated_at,headline,cta_primary_label,cta_primary_href,cta_secondary_label,cta_secondary_href) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        input.slug, input.name, input.short_description, input.full_description, input.category_id, input.product_url, input.demo_url,
        input.seo_title, input.seo_description, input.status, input.display_order, media.logo ?? null, media.cover ?? null, now, now,
        input.headline, input.cta_primary_label, input.cta_primary_href, input.cta_secondary_label, input.cta_secondary_href);
    } else {
      const cur = await db.one<{ logo: string | null; cover: string | null }>("SELECT logo,cover FROM products WHERE id = ?", pid);
      if (!cur) throw new Error("Product not found.");
      const changed = await db.run(
        "UPDATE products SET slug=?,name=?,short_description=?,full_description=?,category_id=?,product_url=?,demo_url=?,seo_title=?,seo_description=?,status=?,display_order=?,headline=?,cta_primary_label=?,cta_primary_href=?,cta_secondary_label=?,cta_secondary_href=?,logo=?,cover=?,version=version+1,updated_at=? WHERE id=? AND version=?",
        input.slug, input.name, input.short_description, input.full_description, input.category_id, input.product_url, input.demo_url,
        input.seo_title, input.seo_description, input.status, input.display_order,
        input.headline, input.cta_primary_label, input.cta_primary_href, input.cta_secondary_label, input.cta_secondary_href,
        media.logo === undefined ? cur.logo : media.logo, media.cover === undefined ? cur.cover : media.cover, now, pid, expectedVersion ?? -1);
      if (changed === 0) throw new Error("This product was changed by someone else. Reload and re-apply your edits.");
      if (media.logo !== undefined) obsolete.push(cur.logo);
      if (media.cover !== undefined) obsolete.push(cur.cover);
    }
    await writeItems(db, pid, input);
    for (const sid of media.removeShotIds) {
      const s = await db.one<{ file: string }>("SELECT file FROM product_media WHERE id = ? AND product_id = ?", sid, pid);
      if (s) { obsolete.push(s.file); await db.run("DELETE FROM product_media WHERE id = ?", sid); }
    }
    let pos = (await db.one<{ m: number | null }>("SELECT MAX(position) AS m FROM product_media WHERE product_id = ?", pid))?.m ?? -1;
    for (const f of media.addShots) await db.run("INSERT INTO product_media (product_id,file,position) VALUES (?,?,?)", pid, f, ++pos);
    return { id: pid, obsolete };
  });
}

export async function setStatus(id: number, status: Status) {
  const r = await run("UPDATE products SET status = ?, version = version + 1, updated_at = ? WHERE id = ?", status, Date.now(), id);
  if (r === 0) throw new Error("Product not found.");
}

/** Permanently deletes a product of any status (callers confirm first). Returns image URLs to remove. */
export function deleteProduct(id: number): Promise<string[]> {
  return tx(async (db) => {
    const p = await db.one<{ logo: string | null; cover: string | null }>("SELECT logo,cover FROM products WHERE id = ?", id);
    if (!p) throw new Error("Product not found.");
    const files = (await db.q<{ file: string }>("SELECT file FROM product_media WHERE product_id = ?", id)).map((m) => m.file);
    await db.run("DELETE FROM products WHERE id = ?", id);
    return [...files, p.logo, p.cover].filter((f): f is string => !!f);
  });
}
