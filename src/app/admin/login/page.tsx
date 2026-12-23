import { redirect } from "next/navigation";
import { StateForm } from "@/components/admin/StateForm";
import { currentAdmin } from "@/lib/session";
import { loginAction } from "../actions";

export const metadata = { title: "Sign in" };

export default async function Login() {
  if (await currentAdmin()) redirect("/admin");
  return (
    <section className="login">
      <h1>Admin sign in</h1>
      <StateForm action={loginAction} submit="Sign in">
        <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="username" required maxLength={254} /></div>
        <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required maxLength={200} /></div>
      </StateForm>
    </section>
  );
}
