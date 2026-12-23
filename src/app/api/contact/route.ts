import { after, NextResponse } from "next/server";
import { MIN_FILL_MS, submissionSchema } from "@/lib/contact-schema";
import { createEnquiry } from "@/lib/enquiries";
import { MailNotConfigured, sendEnquiry } from "@/lib/mail";
import { rateLimited } from "@/lib/rate-limit";
import { SITE_URL } from "@/content/site";

const MAX_BODY = 10_000;
const fail = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status });

export async function POST(req: Request) {
  // CSRF: browsers always send Origin on cross-site POSTs; reject anything not from our site.
  const origin = req.headers.get("origin");
  if (process.env.NODE_ENV === "production" && origin !== new URL(SITE_URL).origin) return fail("Forbidden", 403);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (await rateLimited(`contact:${ip}`)) return fail("Too many requests. Please try again later.", 429);

  const raw = await req.text();
  if (raw.length > MAX_BODY) return fail("Request too large", 413);

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return fail("Invalid request", 400);
  }

  const parsed = submissionSchema.safeParse(json);
  if (!parsed.success) return fail("Please check the form fields and try again.", 400);

  const { website, renderedAt, ...data } = parsed.data;
  // Bots fill the honeypot or submit instantly; pretend success so they learn nothing.
  if (website || Date.now() - renderedAt < MIN_FILL_MS) return NextResponse.json({ ok: true });

  try {
    await createEnquiry(data);
  } catch (e) {
    console.error("enquiry save failed", e);
    return fail("We could not send your message. Please email us directly.", 503);
  }
  // The enquiry is stored; email is a best-effort notification that after() keeps alive on serverless.
  after(() => sendEnquiry(data).catch((e) => console.error("enquiry notification failed", e instanceof MailNotConfigured ? "SMTP not configured" : e)));
  return NextResponse.json({ ok: true });
}
