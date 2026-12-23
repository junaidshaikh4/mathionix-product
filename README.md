# Mathionix corporate website

Next.js (App Router) + TypeScript. Static pages, one API route (`/api/contact`).

## Run
`npm i && cp .env.example .env.local` (fill values) then `npm run dev`.
Checks: `npm run lint && npm run typecheck && npm test && npm run build`.

## Content and admin panel (`/admin`)
Products, website content and enquiries live in PostgreSQL (`DATABASE_URL`; Neon, Supabase, RDS… — the schema is created and seeded automatically on first start). In development without `DATABASE_URL`, an embedded Postgres (PGlite) is used under `./data`; images are validated, re-encoded to WebP and stored in Cloudinary (the DB keeps the URL; replaced/deleted images are removed from Cloudinary). Use your Postgres provider's backups.
First admin (no public registration): `ADMIN_PASSWORD='<12+ chars>' npm run admin:create -- you@company.com "Your Name"`. Further admins and roles are managed in `/admin/users`.
Roles: Super Admin (all), Content Manager (products, content), Enquiry Manager (enquiries). Every admin page, server action and route handler calls `requireAdmin(perm)`; the layout check is UI only.
Products render through one template at `/products/[slug]`; `/crm` and `/ai` redirect to the seeded products. Only `published` products are public; only `archived` ones can be deleted. Static copy (principles, security text) is in `src/content/site.ts`; `/privacy` and `/terms` are stubs for legal.

## Environment variables
`NEXT_PUBLIC_SITE_URL` (canonical, sitemap, form Origin check), `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (required for uploads; server-side only), `DATABASE_URL` (PostgreSQL connection string, **required in production**), and optional `SMTP_*`, `CONTACT_TO`, `CONTACT_FROM` for email notification of new enquiries (enquiries are always stored in the DB).

## Security implemented
CSP, HSTS (prod), nosniff, frame deny, referrer/permissions policies; Origin check on form POST; zod validation client and server; honeypot + minimum fill time; per-IP rate limit; 10 KB body cap; plain-text email only; no secrets in client.

Admin: scrypt password hashing; server-side sessions (hashed token, 8 h, HttpOnly + SameSite=Strict + `__Host-` Secure in production); per-IP login rate limit plus 5-failure/15-minute account lock; generic login errors; audit log; Next server actions' built-in Origin check as CSRF defence; uploads validated by decoding, 5 MB cap, metadata stripped; links restricted to `/` or `https://`; CSV export neutralises spreadsheet formulas; optimistic locking on product edits.

## Known limitations
- Login/contact rate limits are stored in the database (they hold across serverless instances) but are per-IP only; there is no MFA, emailed password reset or CAPTCHA.
- Cloudinary image URLs are public and unguessable, including those of draft products.
- Cloudinary cleanup is best-effort: a failed delete is logged and leaves an unused asset.
- No password-reset email flow: a Super Admin resets passwords in `/admin/users`. No MFA.
- Pages render per request (no CDN caching of HTML).
- Rate limiter is in-memory (per instance); use a shared store if scaled out.
- CSP allows `'unsafe-inline'` scripts (no nonce setup).
- No CAPTCHA; add Turnstile/hCaptcha if spam appears.
- Email notification is untested against a real SMTP server.

## Deploy
Any Node 20+ host (or Vercel): set the env vars, serve over HTTPS, `npm run build && npm start`. Behind a proxy, ensure `x-forwarded-for` is set by the proxy.
