import { insert, one, q, run } from "./db";
import type { ContactInput } from "./contact-schema";

export const STATUSES = ["new", "contacted", "in_progress", "converted", "closed"] as const;
export type EnquiryStatus = (typeof STATUSES)[number];
export type Enquiry = { id: number; name: string; email: string; company: string; phone: string; product: string; message: string; status: EnquiryStatus; notes: string; created_at: number };

export const createEnquiry = (d: ContactInput) =>
  insert("INSERT INTO enquiries (name,email,company,phone,product,message,created_at) VALUES (?,?,?,?,?,?,?)", d.name, d.email, d.company, d.phone, d.product, d.message, Date.now());

export type EnquiryQuery = { search?: string; product?: string; status?: string; sort?: "asc" | "desc"; page?: number; size?: number };

function where(f: EnquiryQuery) {
  const c: string[] = [];
  const p: string[] = [];
  if (f.search) {
    const like = `%${f.search.replace(/[\\%_]/g, "\\$&")}%`;
    c.push("(name ILIKE ? ESCAPE '\\' OR email ILIKE ? ESCAPE '\\' OR company ILIKE ? ESCAPE '\\' OR message ILIKE ? ESCAPE '\\')");
    p.push(like, like, like, like);
  }
  if (f.product) { c.push("product = ?"); p.push(f.product); }
  if (f.status && (STATUSES as readonly string[]).includes(f.status)) { c.push("status = ?"); p.push(f.status); }
  return { sql: c.length ? `WHERE ${c.join(" AND ")}` : "", p };
}

export async function listEnquiries(f: EnquiryQuery) {
  const { sql, p } = where(f);
  const size = f.size ?? 20;
  const page = Math.max(1, f.page ?? 1);
  const total = (await one<{ n: number }>(`SELECT COUNT(*) AS n FROM enquiries ${sql}`, ...p))!.n;
  const rows = await q<Enquiry>(`SELECT * FROM enquiries ${sql} ORDER BY created_at ${f.sort === "asc" ? "ASC" : "DESC"}, id DESC LIMIT ? OFFSET ?`, ...p, size, (page - 1) * size);
  return { rows, total, pages: Math.max(1, Math.ceil(total / size)) };
}
export const allEnquiries = async (f: EnquiryQuery) => (await listEnquiries({ ...f, page: 1, size: 100_000 })).rows;
export const getEnquiry = (id: number) => one<Enquiry>("SELECT * FROM enquiries WHERE id = ?", id);

export async function updateEnquiry(id: number, status: EnquiryStatus, notes: string) {
  if (!STATUSES.includes(status)) throw new Error("Invalid status.");
  if ((await run("UPDATE enquiries SET status = ?, notes = ? WHERE id = ?", status, notes.slice(0, 5000), id)) === 0) throw new Error("Enquiry not found.");
}

/** Spreadsheet apps execute cells starting with = + - @, so those are prefixed with an apostrophe. */
const cell = (v: string | number) => `"${String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
export function toCsv(rows: Enquiry[]) {
  const head = ["Date", "Name", "Email", "Company", "Phone", "Product", "Status", "Message", "Notes"];
  const lines = rows.map((r) => [new Date(r.created_at).toISOString(), r.name, r.email, r.company, r.phone, r.product, r.status, r.message, r.notes].map(cell).join(","));
  return [head.map(cell).join(","), ...lines].join("\r\n");
}
