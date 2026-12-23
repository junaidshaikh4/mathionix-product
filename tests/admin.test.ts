import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { createHash } from "node:crypto";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// DATA_DIR must be set before any lib module opens the database.
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "mx-"));

type Libs = { auth: typeof import("@/lib/auth"); products: typeof import("@/lib/products"); enq: typeof import("@/lib/enquiries"); content: typeof import("@/lib/content"); uploads: typeof import("@/lib/uploads"); audit: typeof import("@/lib/audit") };
let L: Libs;
beforeAll(async () => {
  L = { auth: await import("@/lib/auth"), products: await import("@/lib/products"), enq: await import("@/lib/enquiries"), content: await import("@/lib/content"), uploads: await import("@/lib/uploads"), audit: await import("@/lib/audit") };
});

const input = (o: Partial<import("@/lib/products").ProductInput> = {}) => ({
  slug: "demo", name: "Demo", short_description: "Short", full_description: "", category_id: 1, product_url: null, demo_url: null,
  seo_title: null, seo_description: null, status: "draft" as const, display_order: 5, features: ["A", "B"], benefits: [], useCases: [], faqs: [], ...o,
});
const noMedia = { addShots: [], removeShotIds: [] };

describe("authentication", () => {
  it("logs in, creates a session, rejects bad credentials, locks after repeated failures", () => {
    L.auth.createAdmin("Boss@Corp.com", "Boss", "super_admin", "correct horse battery");
    expect(L.auth.login("boss@corp.com", "wrong")).toBeNull();
    expect(L.auth.login("nobody@corp.com", "x")).toBeNull();
    const token = L.auth.login("boss@corp.com", "correct horse battery")!;
    expect(L.auth.adminByToken(token)?.email).toBe("boss@corp.com");
    for (let i = 0; i < 5; i++) L.auth.login("boss@corp.com", "bad");
    expect(L.auth.login("boss@corp.com", "correct horse battery")).toBeNull(); // locked
    expect(L.auth.login("boss@corp.com", "correct horse battery", Date.now() + 16 * 60_000)).not.toBeNull();
  });
  it("expires and destroys sessions; deactivation kills sessions", () => {
    L.auth.createAdmin("a@corp.com", "A", "content_manager", "another long password");
    const t = L.auth.login("a@corp.com", "another long password")!;
    expect(L.auth.adminByToken(t, Date.now() + 9 * 3600_000)).toBeUndefined();
    L.auth.destroySession(t);
    expect(L.auth.adminByToken(t)).toBeUndefined();
    const t2 = L.auth.login("a@corp.com", "another long password")!;
    const id = L.auth.listAdmins().find((u) => u.email === "a@corp.com")!.id;
    L.auth.setRoleActive(id, "content_manager", false);
    expect(L.auth.adminByToken(t2)).toBeUndefined();
  });
  it("enforces the role matrix and keeps one super admin", () => {
    expect(L.auth.can("content_manager", "enquiries")).toBe(false);
    expect(L.auth.can("enquiry_manager", "content")).toBe(false);
    expect(L.auth.can("content_manager", "users")).toBe(false);
    expect(L.auth.can("super_admin", "users")).toBe(true);
    const boss = L.auth.listAdmins().find((u) => u.email === "boss@corp.com")!;
    expect(() => L.auth.setRoleActive(boss.id, "super_admin", false)).toThrow(/Super Admin/);
  });
  it("rejects short passwords", () => expect(() => L.auth.createAdmin("s@corp.com", "S", "super_admin", "short")).toThrow());
});

describe("products and public visibility", () => {
  it("drafts are hidden, publishing shows, unpublish and archive hide again", () => {
    const { id } = L.products.saveProduct(input(), noMedia);
    expect(L.products.getPublishedBySlug("demo")).toBeUndefined();
    L.products.setStatus(id, "published");
    expect(L.products.getPublishedBySlug("demo")?.features).toEqual(["A", "B"]);
    L.products.setStatus(id, "draft");
    expect(L.products.getPublishedBySlug("demo")).toBeUndefined();
    L.products.setStatus(id, "archived");
    expect(L.products.getPublishedProducts().some((p) => p.slug === "demo")).toBe(false);
  });
  it("edits are visible, stale edits are rejected, duplicate slugs fail", () => {
    const { id } = L.products.saveProduct(input({ slug: "edit-me", status: "published" }), noMedia);
    const v = L.products.getProductById(id)!.version;
    L.products.saveProduct(input({ slug: "edit-me", name: "Renamed", status: "published", features: ["Z"] }), noMedia, id, v);
    expect(L.products.getPublishedBySlug("edit-me")).toMatchObject({ name: "Renamed", features: ["Z"] });
    expect(() => L.products.saveProduct(input({ slug: "edit-me" }), noMedia, id, v)).toThrow(/changed by someone else/);
    expect(() => L.products.saveProduct(input({ slug: "edit-me" }), noMedia)).toThrow(/UNIQUE/);
  });
  it("stores and returns FAQs in order, replacing them on edit", () => {
    const { id } = L.products.saveProduct(input({ slug: "faq", status: "published", faqs: [{ question: "Q1?", answer: "A1" }, { question: "Q2?", answer: "A2" }] }), noMedia);
    expect(L.products.getPublishedBySlug("faq")?.faqs.map((f) => f.question)).toEqual(["Q1?", "Q2?"]);
    const v = L.products.getProductById(id)!.version;
    L.products.saveProduct(input({ slug: "faq", status: "published", faqs: [{ question: "Only", answer: "One" }] }), noMedia, id, v);
    expect(L.products.getProductById(id)!.faqs).toEqual([{ question: "Only", answer: "One" }]);
  });
  it("only archived products can be deleted", () => {
    const { id } = L.products.saveProduct(input({ slug: "del" }), noMedia);
    expect(() => L.products.deleteProduct(id)).toThrow(/Archive/);
    L.products.setStatus(id, "archived");
    L.products.deleteProduct(id);
    expect(L.products.getProductById(id)).toBeUndefined();
  });
  it("dashboard stats come from the database", () => {
    const s = L.products.dashboardStats();
    expect(s.published).toBeGreaterThanOrEqual(2); // seeded products
  });
});

describe("uploads (Cloudinary)", () => {
  const file = (buf: Buffer, name: string) => new File([new Uint8Array(buf)], name);
  const URL1 = "https://res.cloudinary.com/demo/image/upload/v1/mathionix/abc.webp";
  let calls: { url: string; body: FormData }[];
  beforeEach(() => {
    calls = [];
    process.env.CLOUDINARY_CLOUD_NAME = "demo";
    process.env.CLOUDINARY_API_KEY = "key123";
    process.env.CLOUDINARY_API_SECRET = "secret456";
    vi.stubGlobal("fetch", async (url: string, init: { body: FormData }) => {
      calls.push({ url, body: init.body });
      return new Response(JSON.stringify({ secure_url: URL1, result: "ok" }));
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("re-encodes a real image and uploads it with a valid signature, never sending the secret", async () => {
    const png = await sharp({ create: { width: 10, height: 10, channels: 3, background: "#fff" } }).png().toBuffer();
    expect(await L.uploads.storeImage(file(png, "x.png"))).toBe(URL1);
    const { url, body } = calls[0];
    expect(url).toBe("https://api.cloudinary.com/v1_1/demo/image/upload");
    expect(body.get("api_key")).toBe("key123");
    const expected = createHash("sha1").update(`folder=mathionix&timestamp=${body.get("timestamp")}secret456`).digest("hex");
    expect(body.get("signature")).toBe(expected);
    expect([...body.values()].some((v) => v === "secret456")).toBe(false);
  });
  it("rejects non-images and oversized files before any network call", async () => {
    await expect(L.uploads.storeImage(file(Buffer.from("<svg onload=alert(1)>"), "x.png"))).rejects.toThrow(/valid JPG/);
    await expect(L.uploads.storeImage(file(Buffer.alloc(6 * 1024 * 1024), "big.png"))).rejects.toThrow(/5 MB/);
    expect(calls).toHaveLength(0);
  });
  it("fails cleanly when Cloudinary errors or is not configured", async () => {
    const png = await sharp({ create: { width: 4, height: 4, channels: 3, background: "#000" } }).png().toBuffer();
    vi.stubGlobal("fetch", async () => new Response("nope", { status: 401 }));
    await expect(L.uploads.storeImage(file(png, "x.png"))).rejects.toThrow(/Image upload failed/);
    delete process.env.CLOUDINARY_API_SECRET;
    await expect(L.uploads.storeImage(file(png, "x.png"))).rejects.toThrow(/not configured/);
  });
  it("destroys only valid Cloudinary URLs by public id", async () => {
    await L.uploads.removeFiles([URL1, null, "/etc/passwd", "https://evil.com/image/upload/x.webp"]);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.cloudinary.com/v1_1/demo/image/destroy");
    expect(calls[0].body.get("public_id")).toBe("mathionix/abc");
  });
  it("builds delivery URLs with transformations", async () => {
    const { imageUrl } = await import("@/lib/image-url");
    expect(imageUrl(URL1, 800)).toBe("https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_800,c_limit/v1/mathionix/abc.webp");
  });
});

describe("site content and enquiries", () => {
  it("rejects unsafe links and over-long values", () => {
    expect(L.content.isSafeLink("javascript:alert(1)")).toBe(false);
    expect(L.content.isSafeLink("//evil.com")).toBe(false);
    expect(L.content.isSafeLink("/contact")).toBe(true);
    expect(L.content.isSafeLink("https://x.com/a")).toBe(true);
    expect(Object.keys(L.content.validateContent({ cta_primary_href: "javascript:x", hero_title: "x".repeat(500) }).errors)).toEqual(["hero_title", "cta_primary_href"]);
  });
  it("saves content and returns it over defaults", () => {
    const { values } = L.content.validateContent({ hero_title: "New title" });
    L.content.saveContent(values);
    expect(L.content.getContent().hero_title).toBe("New title");
  });
  it("filters, searches (LIKE-escaped), updates status and neutralises CSV formulas", () => {
    const base = { name: "=cmd()", email: "e@x.com", company: "100% Co", phone: "", product: "CRM" as const, message: "hi" };
    const id = L.enq.createEnquiry(base);
    L.enq.createEnquiry({ ...base, name: "Other", company: "Zed", product: "Both" });
    expect(L.enq.listEnquiries({ search: "100%" }).total).toBe(1);
    expect(L.enq.listEnquiries({ search: "%" }).total).toBe(1); // % is literal, not a wildcard
    expect(L.enq.listEnquiries({ product: "Both" }).total).toBe(1);
    L.enq.updateEnquiry(id, "contacted", "called");
    expect(L.enq.listEnquiries({ status: "contacted" }).rows[0].notes).toBe("called");
    expect(() => L.enq.updateEnquiry(id, "bogus" as never, "")).toThrow();
    expect(L.enq.toCsv(L.enq.allEnquiries({ search: "100%" }))).toContain(`"'=cmd()"`);
  });
  it("records audit entries", () => {
    L.audit.audit(null, "test.action", "x");
    expect(L.audit.recentAudit(1)[0].action).toBe("test.action");
  });
});
