import { q, run } from "./db";

export const audit = async (adminId: number | null, action: string, target = "") =>
  void (await run("INSERT INTO audit_logs (admin_id, action, target, created_at) VALUES (?,?,?,?)", adminId, action, target.slice(0, 200), Date.now()));

export const recentAudit = (limit = 100) =>
  q<{ id: number; action: string; target: string; created_at: number; email: string | null }>(
    "SELECT l.id,l.action,l.target,l.created_at,a.email FROM audit_logs l LEFT JOIN admins a ON a.id = l.admin_id ORDER BY l.id DESC LIMIT ?", limit);
