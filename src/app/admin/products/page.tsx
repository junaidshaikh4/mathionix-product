import Link from "next/link";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { Pagination } from "@/components/admin/Pagination";
import { listProducts } from "@/lib/products";
import { requireAdmin } from "@/lib/session";
import { deleteProductAction } from "../actions";

export const metadata = { title: "Products" };

export default async function Products({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireAdmin("content");
  const { q = "", page = "1" } = await searchParams;
  const { rows, total, pages } = await listProducts(q.slice(0, 100), Math.max(1, Number(page) || 1));
  return (
    <>
      <div className="head-row"><h1>Products</h1><Link className="btn btn-primary" href="/admin/products/new">New product</Link></div>
      <form className="filters" role="search"><input name="q" defaultValue={q} placeholder="Search name or slug" aria-label="Search products" /><button className="btn btn-secondary">Search</button></form>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Name</th><th>Category</th><th>Status</th><th>Order</th><th>Updated</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td><Link href={`/admin/products/${p.id}`}>{p.name}</Link><br /><small className="muted">/{p.slug}</small></td>
                <td>{p.category}</td><td><span className={`badge badge-${p.status}`}>{p.status}</span></td><td>{p.display_order}</td>
                <td>{new Date(p.updated_at).toLocaleDateString("en-GB")}</td>
                <td><form action={deleteProductAction}><input type="hidden" name="id" value={p.id} /><ConfirmButton label="Delete" confirmLabel="Yes, delete" danger /></form></td>
              </tr>
            ))}
          </tbody>
        </table>
        {total === 0 && <p className="empty">No products found. <Link href="/admin/products/new">Create your first product</Link>.</p>}
      </div>
      <Pagination page={Math.max(1, Number(page) || 1)} pages={pages} base="/admin/products" params={{ q }} />
    </>
  );
}
