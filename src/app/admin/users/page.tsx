import { ROLES, listAdmins } from "@/lib/auth";
import { StateForm } from "@/components/admin/StateForm";
import { requireAdmin } from "@/lib/session";
import { createUserAction, updateUserAction } from "../actions";

export const metadata = { title: "Admins" };

export default async function Users() {
  const me = await requireAdmin("users");
  const admins = await listAdmins();
  return (
    <>
      <h1>Admin users</h1>
      <ul className="user-list">
        {admins.map((u) => (
          <li key={u.id}>
            <p><strong>{u.name}</strong><br /><small className="muted">{u.email}</small></p>
            <form action={updateUserAction} className="inline-form">
              <input type="hidden" name="id" value={u.id} />
              <select name="role" defaultValue={u.role} aria-label={`Role for ${u.email}`} disabled={u.id === me.id}>{ROLES.map((r) => <option key={r} value={r}>{r.replace("_", " ")}</option>)}</select>
              {u.id === me.id && <input type="hidden" name="role" value={u.role} />}
              <label><input type="checkbox" name="active" defaultChecked={!!u.active} disabled={u.id === me.id} /> Active</label>
              {u.id === me.id && <input type="hidden" name="active" value="on" />}
              <input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={200} placeholder="New password (optional)" aria-label={`New password for ${u.email}`} />
              <button className="btn btn-secondary">Save</button>
            </form>
          </li>
        ))}
      </ul>
      <h2>Create admin</h2>
      <StateForm action={createUserAction} submit="Create admin">
        <div className="field"><label htmlFor="name">Name</label><input id="name" name="name" required maxLength={100} /></div>
        <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" required maxLength={254} /></div>
        <div className="field"><label htmlFor="role">Role</label><select id="role" name="role">{ROLES.map((r) => <option key={r} value={r}>{r.replace("_", " ")}</option>)}</select></div>
        <div className="field"><label htmlFor="password">Initial password (12+ characters)</label><input id="password" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={200} /></div>
      </StateForm>
    </>
  );
}
