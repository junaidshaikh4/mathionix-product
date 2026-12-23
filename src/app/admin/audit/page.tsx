import { recentAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Audit log" };

export default async function Audit() {
  await requireAdmin("users");
  const rows = await recentAudit(200);
  return (
    <>
      <h1>Audit log</h1>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Target</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td>{new Date(r.created_at).toLocaleString("en-GB")}</td><td>{r.email ?? "—"}</td><td>{r.action}</td><td>{r.target}</td></tr>)}</tbody>
        </table>
        {rows.length === 0 && <p className="empty">No activity yet.</p>}
      </div>
    </>
  );
}
