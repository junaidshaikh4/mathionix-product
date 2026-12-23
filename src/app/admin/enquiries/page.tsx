import Link from "next/link";
import { Pagination } from "@/components/admin/Pagination";
import { STATUSES, listEnquiries } from "@/lib/enquiries";
import { PRODUCTS_OF_INTEREST } from "@/lib/contact-schema";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Enquiries" };
type SP = { q?: string; product?: string; status?: string; sort?: string; page?: string };

export default async function Enquiries({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin("enquiries");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const f = { search: sp.q?.slice(0, 100), product: sp.product, status: sp.status, sort: sp.sort === "asc" ? ("asc" as const) : ("desc" as const) };
  const { rows, total, pages } = await listEnquiries({ ...f, page });
  const exportQs = new URLSearchParams(Object.entries({ q: sp.q, product: sp.product, status: sp.status, sort: sp.sort }).filter((e): e is [string, string] => !!e[1]));
  return (
    <>
      <div className="head-row"><h1>Enquiries</h1><a className="btn btn-secondary" href={`/admin/enquiries/export?${exportQs}`}>Export CSV</a></div>
      <form className="filters" role="search">
        <input name="q" defaultValue={sp.q} placeholder="Search name, email, company, message" aria-label="Search enquiries" />
        <select name="product" defaultValue={sp.product ?? ""} aria-label="Product"><option value="">All products</option>{PRODUCTS_OF_INTEREST.map((p) => <option key={p}>{p}</option>)}</select>
        <select name="status" defaultValue={sp.status ?? ""} aria-label="Status"><option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}</select>
        <select name="sort" defaultValue={f.sort} aria-label="Sort"><option value="desc">Newest first</option><option value="asc">Oldest first</option></select>
        <button className="btn btn-secondary">Apply</button>
      </form>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Name</th><th>Company</th><th>Product</th><th>Status</th><th>Submitted</th></tr></thead>
          <tbody>{rows.map((e) => (
            <tr key={e.id}><td><Link href={`/admin/enquiries/${e.id}`}>{e.name}</Link><br /><small className="muted">{e.email}</small></td><td>{e.company}</td><td>{e.product}</td>
              <td><span className={`badge badge-${e.status}`}>{e.status.replace("_", " ")}</span></td><td>{new Date(e.created_at).toLocaleDateString("en-GB")}</td></tr>
          ))}</tbody>
        </table>
        {total === 0 && <p className="empty">No enquiries match.</p>}
      </div>
      <Pagination page={page} pages={pages} base="/admin/enquiries" params={{ q: sp.q, product: sp.product, status: sp.status, sort: sp.sort }} />
    </>
  );
}
