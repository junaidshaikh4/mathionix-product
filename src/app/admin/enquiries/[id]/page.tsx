import { notFound } from "next/navigation";
import { STATUSES, getEnquiry } from "@/lib/enquiries";
import { requireAdmin } from "@/lib/session";
import { updateEnquiryAction } from "../../actions";

export const metadata = { title: "Enquiry" };

export default async function EnquiryDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("enquiries");
  const e = await getEnquiry(Number((await params).id));
  if (!e) notFound();
  return (
    <>
      <h1>{e.name}</h1>
      <dl className="details">
        <dt>Email</dt><dd><a href={`mailto:${e.email}`}>{e.email}</a></dd>
        <dt>Company</dt><dd>{e.company}</dd><dt>Phone</dt><dd>{e.phone || "—"}</dd>
        <dt>Product</dt><dd>{e.product}</dd><dt>Submitted</dt><dd>{new Date(e.created_at).toLocaleString("en-GB")}</dd>
        <dt>Message</dt><dd className="pre">{e.message}</dd>
      </dl>
      <form action={updateEnquiryAction} className="form">
        <input type="hidden" name="id" value={e.id} />
        <div className="field"><label htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={e.status}>{STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}</select></div>
        <div className="field"><label htmlFor="notes">Internal notes</label><textarea id="notes" name="notes" rows={5} maxLength={5000} defaultValue={e.notes} /></div>
        <div><button className="btn btn-primary" type="submit">Save</button></div>
      </form>
    </>
  );
}
