import Link from "next/link";
import { can } from "@/lib/auth";
import { dashboardStats } from "@/lib/products";
import { requireAdmin } from "@/lib/session";

const d = (t: number) => new Date(t).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

export default async function Dashboard() {
  const a = await requireAdmin();
  const s = await dashboardStats();
  const content = can(a.role, "content");
  const enq = can(a.role, "enquiries");
  return (
    <>
      <h1>Dashboard</h1>
      <dl className="stats">
        {content && <><div><dt>Total products</dt><dd>{s.total}</dd></div><div><dt>Published</dt><dd>{s.published}</dd></div><div><dt>Drafts</dt><dd>{s.draft}</dd></div></>}
        {enq && <><div><dt>Total enquiries</dt><dd>{s.enquiries}</dd></div><div><dt>New enquiries</dt><dd>{s.newEnquiries}</dd></div></>}
      </dl>
      <div className="actions">
        {content && <><Link className="btn btn-primary" href="/admin/products/new">New product</Link><Link className="btn btn-secondary" href="/admin/content">Edit website content</Link></>}
        {enq && <Link className="btn btn-secondary" href="/admin/enquiries">View enquiries</Link>}
      </div>
      <div className="two-col">
        {content && (
          <section><h2>Recently updated products</h2>
            <table className="table"><tbody>{s.recentProducts.map((p) => <tr key={p.id}><td><Link href={`/admin/products/${p.id}`}>{p.name}</Link></td><td><span className={`badge badge-${p.status}`}>{p.status}</span></td><td>{d(p.updated_at)}</td></tr>)}</tbody></table>
            {s.recentProducts.length === 0 && <p className="muted">No products yet.</p>}
          </section>
        )}
        {enq && (
          <section><h2>Recent enquiries</h2>
            <table className="table"><tbody>{s.recentEnquiries.map((e) => <tr key={e.id}><td><Link href={`/admin/enquiries/${e.id}`}>{e.name}</Link></td><td>{e.company}</td><td>{d(e.created_at)}</td></tr>)}</tbody></table>
            {s.recentEnquiries.length === 0 && <p className="muted">No enquiries yet.</p>}
          </section>
        )}
      </div>
    </>
  );
}
