import { describe, expect, it, vi, beforeEach } from "vitest";
import { contactSchema } from "@/lib/contact-schema";
import { rateLimited } from "@/lib/rate-limit";

const valid = { name: "Ada Lovelace", email: "ada@corp.com", company: "Corp", phone: "", product: "CRM", message: "Hello" };

describe("contactSchema", () => {
  it("accepts valid input", () => expect(contactSchema.safeParse(valid).success).toBe(true));
  it("rejects bad email, product and empty message", () => {
    expect(contactSchema.safeParse({ ...valid, email: "x" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...valid, product: "Other" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...valid, message: "  " }).success).toBe(false);
  });
});

describe("rateLimited", () => {
  it("blocks after the limit and recovers after the window", () => {
    for (let i = 0; i < 5; i++) expect(rateLimited("a", 5, 1000, 0)).toBe(false);
    expect(rateLimited("a", 5, 1000, 10)).toBe(true);
    expect(rateLimited("a", 5, 1000, 5000)).toBe(false);
  });
});

describe("POST /api/contact", () => {
  const createEnquiry = vi.fn();
  beforeEach(() => {
    vi.resetModules();
    createEnquiry.mockReset();
    vi.doMock("@/lib/enquiries", () => ({ createEnquiry }));
    vi.doMock("@/lib/mail", () => ({ sendEnquiry: () => Promise.resolve(), MailNotConfigured: class extends Error {} }));
  });
  const call = async (body: unknown, ip = "1.1.1.1") => {
    const { POST } = await import("@/app/api/contact/route");
    return POST(new Request("http://x/api/contact", { method: "POST", headers: { "x-forwarded-for": ip }, body: JSON.stringify(body) }));
  };

  it("stores a valid, slow submission", async () => {
    expect((await call({ ...valid, renderedAt: Date.now() - 10_000 }, "2.2.2.2")).status).toBe(200);
    expect(createEnquiry).toHaveBeenCalledOnce();
  });
  it("silently drops honeypot and too-fast submissions", async () => {
    expect((await call({ ...valid, website: "spam", renderedAt: Date.now() - 10_000 }, "3.3.3.3")).status).toBe(200);
    expect((await call({ ...valid, renderedAt: Date.now() }, "3.3.3.3")).status).toBe(200);
    expect(createEnquiry).not.toHaveBeenCalled();
  });
  it("rejects invalid input with 400 and storage failure with 503", async () => {
    expect((await call({ ...valid, email: "x", renderedAt: 0 }, "4.4.4.4")).status).toBe(400);
    createEnquiry.mockImplementation(() => { throw new Error("db"); });
    expect((await call({ ...valid, renderedAt: Date.now() - 10_000 }, "4.4.4.4")).status).toBe(503);
  });
});
