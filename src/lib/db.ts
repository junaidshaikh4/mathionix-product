import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { SEED_PRODUCTS } from "./seed";

/**
 * Postgres access. Production uses `pg` with DATABASE_URL (Neon, Supabase, RDS…).
 * Local dev and tests use PGlite (real Postgres in-process) when DATABASE_URL is unset, so no database server is needed.
 * SQL is written with `?` placeholders and rewritten to $1, $2…
 */
type P = string | number | null;
type Result = { rows: Record<string, unknown>[]; count: number };
type Runner = { query(sql: string, params?: P[]): Promise<Result>; script(sql: string): Promise<void> };

export type Db = {
  q<T>(sql: string, ...p: P[]): Promise<T[]>;
  one<T>(sql: string, ...p: P[]): Promise<T | undefined>;
  run(sql: string, ...p: P[]): Promise<number>;
  /** INSERT … RETURNING id; resolves to the new id. */
  insert(sql: string, ...p: P[]): Promise<number>;
  /** Multi-statement SQL without parameters (DDL). */
  script(sql: string): Promise<void>;
};

const SCHEMA = `
CREATE TABLE IF NOT EXISTS admins (
  id SERIAL PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin','content_manager','enquiry_manager')),
  active INTEGER NOT NULL DEFAULT 1, failed_count INTEGER NOT NULL DEFAULT 0, locked_until BIGINT NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE, expires_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS categories (id SERIAL PRIMARY KEY, name TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, short_description TEXT NOT NULL,
  full_description TEXT NOT NULL DEFAULT '', category_id INTEGER NOT NULL REFERENCES categories(id),
  logo TEXT, cover TEXT, product_url TEXT, demo_url TEXT, seo_title TEXT, seo_description TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  display_order INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1,
  created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL);
CREATE INDEX IF NOT EXISTS products_status_order ON products(status, display_order);
CREATE TABLE IF NOT EXISTS product_items (
  id SERIAL PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('feature','benefit','use_case')), text TEXT NOT NULL, position INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS product_items_p ON product_items(product_id, kind, position);
CREATE TABLE IF NOT EXISTS product_faqs (
  id SERIAL PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  question TEXT NOT NULL, answer TEXT NOT NULL, position INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS product_faqs_p ON product_faqs(product_id, position);
CREATE TABLE IF NOT EXISTS product_media (
  id SERIAL PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  file TEXT NOT NULL, position INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS product_media_p ON product_media(product_id, position);
CREATE TABLE IF NOT EXISTS site_content (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS enquiries (
  id SERIAL PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, company TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '',
  product TEXT NOT NULL, message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','in_progress','converted','closed')),
  notes TEXT NOT NULL DEFAULT '', created_at BIGINT NOT NULL);
CREATE INDEX IF NOT EXISTS enquiries_created ON enquiries(created_at DESC);
CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY, admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL, action TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT '', created_at BIGINT NOT NULL);
CREATE INDEX IF NOT EXISTS audit_created ON audit_logs(created_at DESC);
CREATE TABLE IF NOT EXISTS rate_hits (key TEXT NOT NULL, at BIGINT NOT NULL);
CREATE INDEX IF NOT EXISTS rate_hits_key ON rate_hits(key, at);
`;

/** Additive migration for the product-page redesign; runs only when the new columns are missing. */
const MIGRATION = `
ALTER TABLE products ADD COLUMN IF NOT EXISTS headline TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS cta_primary_label TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS cta_primary_href TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS cta_secondary_label TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS cta_secondary_href TEXT;
ALTER TABLE product_media ADD COLUMN IF NOT EXISTS caption TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS product_blocks (
  id SERIAL PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('feature','step','problem','integration')),
  title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', bullets TEXT NOT NULL DEFAULT '', image_ref TEXT NOT NULL DEFAULT '', position INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS product_blocks_p ON product_blocks(product_id, kind, position);
`;

const toPg = (sql: string) => { let i = 0; return sql.replace(/\?/g, () => `$${++i}`); };

function wrap(r: Runner): Db {
  const q = async <T,>(sql: string, ...p: P[]) => (await r.query(toPg(sql), p)).rows.map((x) => ({ ...x })) as T[];
  return {
    q,
    one: async <T,>(sql: string, ...p: P[]) => (await q<T>(sql, ...p))[0],
    run: async (sql, ...p) => (await r.query(toPg(sql), p)).count,
    insert: async (sql, ...p) => Number((await r.query(`${toPg(sql)} RETURNING id`, p)).rows[0].id),
    script: (sql) => r.script(sql),
  };
}

type Engine = { db: Db; tx<T>(fn: (db: Db) => Promise<T>): Promise<T> };

async function connect(): Promise<Engine> {
  const url = process.env.DATABASE_URL;
  if (url) {
    pg.types.setTypeParser(20, Number); // BIGINT → number (timestamps and counts fit in 2^53)
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    // shortcut: encrypted but the server certificate is not verified (managed poolers use their own CA), pin the CA when you can.
    const pool = new pg.Pool({ connectionString: url, max: 3, ssl: local ? undefined : { rejectUnauthorized: false } });
    const runner = (c: pg.Pool | pg.PoolClient): Runner => ({
      query: async (sql, params) => { const res = await c.query(sql, params); return { rows: res.rows, count: res.rowCount ?? 0 }; },
      script: async (sql) => { await c.query(sql); },
    });
    return {
      db: wrap(runner(pool)),
      async tx(fn) {
        const c = await pool.connect();
        try {
          await c.query("BEGIN");
          const out = await fn(wrap(runner(c)));
          await c.query("COMMIT");
          return out;
        } catch (e) {
          await c.query("ROLLBACK");
          throw e;
        } finally {
          c.release();
        }
      },
    };
  }
  if (process.env.NODE_ENV === "production") throw new Error("DATABASE_URL is required in production.");

  const { PGlite } = await import("@electric-sql/pglite");
  const dir = process.env.NODE_ENV === "test" ? undefined : path.join(process.env.DATA_DIR ?? path.join(process.cwd(), "data"), "pglite");
  if (dir) fs.mkdirSync(path.dirname(dir), { recursive: true });
  const lite = new PGlite(dir, { parsers: { 20: Number } });
  const runner = (c: { query: PGliteQuery; exec: (s: string) => Promise<unknown> }): Runner => ({
    query: async (sql, params) => { const res = await c.query(sql, params); return { rows: res.rows as Record<string, unknown>[], count: res.affectedRows ?? 0 }; },
    script: async (sql) => { await c.exec(sql); },
  });
  return {
    db: wrap(runner(lite)),
    tx: (fn) => lite.transaction((t) => fn(wrap(runner(t)))),
  };
}
type PGliteQuery = (sql: string, params?: P[]) => Promise<{ rows: unknown[]; affectedRows?: number }>;

async function seed(db: Db) {
  for (const c of ["CRM", "AI Application"]) await db.run("INSERT INTO categories (name) VALUES (?) ON CONFLICT (name) DO NOTHING", c);
  if ((await db.one<{ n: number }>("SELECT COUNT(*) AS n FROM products"))!.n > 0) return;
  const now = Date.now();
  for (const [i, p] of SEED_PRODUCTS.entries()) {
    const cat = (await db.one<{ id: number }>("SELECT id FROM categories WHERE name = ?", p.category))!;
    const id = await db.insert(
      "INSERT INTO products (slug,name,short_description,full_description,category_id,status,display_order,created_at,updated_at,headline) VALUES (?,?,?,?,?,'published',?,?,?,?)",
      p.slug, p.name, p.short, p.full, cat.id, i, now, now, ("headline" in p ? p.headline : null) ?? null,
    );
    for (const k of ["feature", "benefit", "use_case"] as const)
      for (const [pos, t] of p[k].entries()) await db.run("INSERT INTO product_items (product_id,kind,text,position) VALUES (?,?,?,?)", id, k, t, pos);
  }
}

async function init(): Promise<Engine> {
  const engine = await connect();
  // The advisory lock serialises schema creation and seeding across concurrent cold starts.
  await engine.tx(async (db) => {
    await db.run("SELECT pg_advisory_xact_lock(727)");
    await db.script(SCHEMA);
    const migrated = await db.one("SELECT 1 AS ok FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'products' AND column_name = 'headline'");
    if (!migrated) await db.script(MIGRATION);
    await seed(db);
  });
  return engine;
}

const g = globalThis as unknown as { __engine?: Promise<Engine> };
const engine = () => (g.__engine ??= init().catch((e) => { g.__engine = undefined; throw e; }));

export const q = async <T,>(sql: string, ...p: P[]) => (await engine()).db.q<T>(sql, ...p);
export const one = async <T,>(sql: string, ...p: P[]) => (await engine()).db.one<T>(sql, ...p);
export const run = async (sql: string, ...p: P[]) => (await engine()).db.run(sql, ...p);
export const insert = async (sql: string, ...p: P[]) => (await engine()).db.insert(sql, ...p);
export const tx = async <T,>(fn: (db: Db) => Promise<T>) => (await engine()).tx(fn);
