import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { ProductForm } from "@/components/admin/ProductForm";
import { getCategories, getProductById } from "@/lib/products";
import { requireAdmin } from "@/lib/session";
import { deleteProductAction, setStatusAction } from "../../actions";

export const metadata = { title: "Edit product" };

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("content");
  const p = await getProductById(Number((await params).id));
  if (!p) notFound();
  const status = (s: string, label: string, confirm = false) => (
    <form action={setStatusAction}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="status" value={s} />
      {confirm ? <ConfirmButton label={label} /> : <button className="btn btn-secondary" type="submit">{label}</button>}</form>
  );
  return (
    <>
      <div className="head-row"><h1>{p.name} <span className={`badge badge-${p.status}`}>{p.status}</span></h1></div>
      <div className="actions bar">
        <Link className="btn btn-secondary" href={`/admin/products/${p.id}/preview`}>Preview</Link>
        {p.status === "published" && <Link className="btn btn-secondary" href={`/products/${p.slug}`}>View live</Link>}
        {p.status !== "published" && status("published", "Publish")}
        {p.status === "published" && status("draft", "Unpublish")}
        {p.status !== "archived" && status("archived", "Archive", true)}
        {p.status === "archived" && (
          <form action={deleteProductAction}><input type="hidden" name="id" value={p.id} /><ConfirmButton label="Delete permanently" confirmLabel="Yes, delete" danger /></form>
        )}
      </div>
      <ProductForm key={p.version} product={p} categories={await getCategories()} />
    </>
  );
}
