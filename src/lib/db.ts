import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { SEED_PRODUCTS } from "./seed";

export const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), "data");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin','content_manager','enquiry_manager')),
  active INTEGER NOT NULL DEFAULT 1, failed_count INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, short_description TEXT NOT NULL,
  full_description TEXT NOT NULL DEFAULT '', category_id INTEGER NOT NULL REFERENCES categories(id),
  logo TEXT, cover TEXT, product_url TEXT, demo_url TEXT, seo_title TEXT, seo_description TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  display_order INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS products_status_order ON products(status, display_order);
CREATE TABLE IF NOT EXISTS product_items (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('feature','benefit','use_case')), text TEXT NOT NULL, position INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS product_items_p ON product_items(product_id, kind, position);
CREATE TABLE IF NOT EXISTS product_faqs (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  question TEXT NOT NULL, answer TEXT NOT NULL, position INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS product_faqs_p ON product_faqs(product_id, position);
CREATE TABLE IF NOT EXISTS product_media (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  file TEXT NOT NULL, position INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS product_media_p ON product_media(product_id, position);
CREATE TABLE IF NOT EXISTS site_content (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, company TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '',
  product TEXT NOT NULL, message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','in_progress','converted','closed')),
  notes TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS enquiries_created ON enquiries(created_at DESC);
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY, admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL, action TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS audit_created ON audit_logs(created_at DESC);
`;

function open(): DatabaseSync {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(path.join(DATA_DIR, "app.db"));
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  db.exec(SCHEMA);
  seed(db);
  return db;
}

function seed(db: DatabaseSync) {
  const ins = db.prepare("INSERT OR IGNORE INTO categories (name) VALUES (?)");
  for (const c of ["CRM", "AI Application"]) ins.run(c);
  if ((db.prepare("SELECT COUNT(*) AS n FROM products").get() as { n: number }).n > 0) return;
  const now = Date.now();
  SEED_PRODUCTS.forEach((p, i) => {
    const cat = db.prepare("SELECT id FROM categories WHERE name = ?").get(p.category) as { id: number };
    const { lastInsertRowid: id } = db
      .prepare("INSERT INTO products (slug,name,short_description,full_description,category_id,status,display_order,created_at,updated_at) VALUES (?,?,?,?,?, 'published',?,?,?)")
      .run(p.slug, p.name, p.short, p.full, cat.id, i, now, now);
    const item = db.prepare("INSERT INTO product_items (product_id,kind,text,position) VALUES (?,?,?,?)");
    (["feature", "benefit", "use_case"] as const).forEach((k) =>
      p[k].forEach((t, pos) => item.run(id, k, t, pos)),
    );
  });
}

const g = globalThis as unknown as { __db?: DatabaseSync };
export const getDb = () => (g.__db ??= open());

export function q<T>(sql: string, ...params: (string | number | null)[]): T[] {
  // node:sqlite rows have a null prototype, which React cannot pass to client components; copy to plain objects.
  return getDb().prepare(sql).all(...params).map((r) => ({ ...r })) as unknown as T[];
}
export const one = <T>(sql: string, ...params: (string | number | null)[]) => q<T>(sql, ...params)[0];
export function run(sql: string, ...params: (string | number | null)[]) {
  return getDb().prepare(sql).run(...params);
}

export function tx<T>(fn: () => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const r = fn();
    db.exec("COMMIT");
    return r;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
