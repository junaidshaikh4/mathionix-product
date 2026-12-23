import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { SESSION_SECONDS, adminByToken, can, type Admin, type Perm } from "./auth";

export const COOKIE = process.env.NODE_ENV === "production" ? "__Host-session" : "session";

export async function setSessionCookie(token: string) {
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: SESSION_SECONDS });
}
export async function readSessionToken() {
  return (await cookies()).get(COOKIE)?.value;
}
export async function clearSessionCookie() {
  (await cookies()).delete(COOKIE);
}

export async function currentAdmin(): Promise<Admin | null> {
  const t = await readSessionToken();
  return (t && (await adminByToken(t))) || null;
}

/** Call at the top of every admin page, action and route handler. Layout checks alone are not authorization. */
export async function requireAdmin(perm?: Perm): Promise<Admin> {
  const a = await currentAdmin();
  if (!a) redirect("/admin/login");
  if (perm && !can(a.role, perm)) notFound();
  return a;
}
