import { audit } from "@/lib/audit";
import { allEnquiries, toCsv } from "@/lib/enquiries";
import { requireAdmin } from "@/lib/session";

export async function GET(req: Request) {
  const a = await requireAdmin("enquiries");
  const sp = new URL(req.url).searchParams;
  const rows = await allEnquiries({ search: sp.get("q") ?? undefined, product: sp.get("product") ?? undefined, status: sp.get("status") ?? undefined, sort: sp.get("sort") === "asc" ? "asc" : "desc" });
  await audit(a.id, "enquiry.export", `${rows.length} rows`);
  return new Response(toCsv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="enquiries.csv"', "Cache-Control": "no-store" } });
}
