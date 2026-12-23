import type { Metadata } from "next";
import { Suspense } from "react";
import { can } from "@/lib/auth";
import { currentAdmin } from "@/lib/session";
import { AdminNav } from "@/components/admin/AdminNav";
import { Toast } from "@/components/admin/Toast";
import { logoutAction } from "./actions";
import "./admin.css";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const a = await currentAdmin(); // UI only: every page and action re-checks authorization itself.
  if (!a) return <main className="admin-bare">{children}</main>;
  const links = [
    { href: "/admin", label: "Dashboard", show: true },
    { href: "/admin/products", label: "Products", show: can(a.role, "content") },
    { href: "/admin/content", label: "Website content", show: can(a.role, "content") },
    { href: "/admin/enquiries", label: "Enquiries", show: can(a.role, "enquiries") },
    { href: "/admin/users", label: "Admins", show: can(a.role, "users") },
    { href: "/admin/audit", label: "Audit log", show: can(a.role, "users") },
  ].filter((l) => l.show);
  return (
    <div className="admin-shell">
      <aside className="admin-side">
        <p className="logo">Mathionix<small>Admin</small></p>
        <AdminNav links={links} />
        <div className="admin-user">
          <span>{a.name}</span>
          <small>{a.role.replace("_", " ")}</small>
          <form action={logoutAction}><button className="btn btn-secondary" type="submit">Sign out</button></form>
        </div>
      </aside>
      <main className="admin-main">
        <Suspense><Toast /></Suspense>
        {children}
      </main>
    </div>
  );
}
