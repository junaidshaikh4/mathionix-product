// Usage: ADMIN_PASSWORD='…' npm run admin:create -- email@example.com "Full Name"
// Bootstrap path for the first Super Admin; there is deliberately no public registration.
// Uses DATABASE_URL when set (load it with `node --env-file=.env`), otherwise the local PGlite dev database.
import { createAdmin } from "../src/lib/auth";

const [email, name] = process.argv.slice(2);
const password = process.env.ADMIN_PASSWORD ?? "";
if (!email || !name) throw new Error("Usage: ADMIN_PASSWORD=… npm run admin:create -- <email> <name>");
console.log(`Created super admin #${await createAdmin(email, name, "super_admin", password)}`);
process.exit(0);
