import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { insert, one, q, run, tx } from "./db";

export const ROLES = ["super_admin", "content_manager", "enquiry_manager"] as const;
export type Role = (typeof ROLES)[number];
export type Perm = "content" | "enquiries" | "users";

const PERMS: Record<Role, Perm[]> = {
  super_admin: ["content", "enquiries", "users"],
  content_manager: ["content"],
  enquiry_manager: ["enquiries"],
};
export const can = (role: Role, perm: Perm) => PERMS[role].includes(perm);

export type Admin = { id: number; email: string; name: string; role: Role; active: number };

const SESSION_MS = 8 * 3600_000;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60_000;
const scryptOpts = { N: 32768, maxmem: 64 * 1024 * 1024 };

export function hashPassword(pw: string): string {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${scryptSync(pw, salt, 64, scryptOpts).toString("hex")}`;
}
export function verifyPassword(pw: string, stored: string): boolean {
  const [, salt, hash] = stored.split("$");
  const expected = Buffer.from(hash, "hex");
  return timingSafeEqual(scryptSync(pw, Buffer.from(salt, "hex"), 64, scryptOpts), expected);
}
const DUMMY = hashPassword("dummy-password-for-timing");

export function validatePassword(pw: string): string | null {
  return pw.length >= 12 && pw.length <= 200 ? null : "Password must be 12 to 200 characters.";
}

const sha = (t: string) => createHash("sha256").update(t).digest("hex");

export async function createAdmin(email: string, name: string, role: Role, password: string): Promise<number> {
  const bad = validatePassword(password);
  if (bad) throw new Error(bad);
  return insert("INSERT INTO admins (email,name,password_hash,role,created_at) VALUES (?,?,?,?,?)", email.toLowerCase(), name, hashPassword(password), role, Date.now());
}

/** Returns a session token, or null for any failure (no detail leaked: unknown user, bad password, locked, inactive). */
export async function login(email: string, password: string, now = Date.now()): Promise<string | null> {
  const a = await one<Admin & { password_hash: string; failed_count: number; locked_until: number }>("SELECT * FROM admins WHERE email = ?", email.toLowerCase());
  const ok = verifyPassword(password, a?.password_hash ?? DUMMY);
  if (!a || !a.active || a.locked_until > now) return null;
  if (!ok) {
    const fails = a.failed_count + 1;
    await run("UPDATE admins SET failed_count = ?, locked_until = ? WHERE id = ?", fails >= MAX_FAILS ? 0 : fails, fails >= MAX_FAILS ? now + LOCK_MS : 0, a.id);
    return null;
  }
  await run("UPDATE admins SET failed_count = 0, locked_until = 0 WHERE id = ?", a.id);
  const token = randomBytes(32).toString("base64url");
  await run("DELETE FROM sessions WHERE expires_at < ?", now);
  await run("INSERT INTO sessions (token_hash, admin_id, expires_at) VALUES (?,?,?)", sha(token), a.id, now + SESSION_MS);
  return token;
}

export function adminByToken(token: string, now = Date.now()): Promise<Admin | undefined> {
  return one<Admin>(
    "SELECT a.id,a.email,a.name,a.role,a.active FROM sessions s JOIN admins a ON a.id = s.admin_id WHERE s.token_hash = ? AND s.expires_at > ? AND a.active = 1",
    sha(token), now,
  );
}
export const destroySession = async (token: string) => void (await run("DELETE FROM sessions WHERE token_hash = ?", sha(token)));
export const SESSION_SECONDS = SESSION_MS / 1000;

// --- user management (callers must have checked the "users" permission) ---
export const listAdmins = () => q<Admin & { created_at: number }>("SELECT id,email,name,role,active,created_at FROM admins ORDER BY id");

export function setRoleActive(id: number, role: Role, active: boolean) {
  return tx(async (db) => {
    const target = await db.one<Admin>("SELECT id,role,active FROM admins WHERE id = ?", id);
    if (!target) throw new Error("User not found.");
    const others = (await db.one<{ n: number }>("SELECT COUNT(*) AS n FROM admins WHERE role='super_admin' AND active=1 AND id != ?", id))!.n;
    if (target.role === "super_admin" && target.active && (role !== "super_admin" || !active) && others === 0)
      throw new Error("At least one active Super Admin is required.");
    await db.run("UPDATE admins SET role = ?, active = ? WHERE id = ?", role, active ? 1 : 0, id);
    if (!active) await db.run("DELETE FROM sessions WHERE admin_id = ?", id);
  });
}
export async function resetPassword(id: number, password: string) {
  const bad = validatePassword(password);
  if (bad) throw new Error(bad);
  await run("UPDATE admins SET password_hash = ?, failed_count = 0, locked_until = 0 WHERE id = ?", hashPassword(password), id);
  await run("DELETE FROM sessions WHERE admin_id = ?", id);
}
