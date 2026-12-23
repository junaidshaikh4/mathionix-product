import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { createHash } from "node:crypto";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// DATA_DIR must be set before any lib module opens the database.
if (!process.env.TEST_DATABASE_URL) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = process.env.TEST_DATABASE_URL; // default: in-memory PGlite; set TEST_DATABASE_URL to run against a real server
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "mx-"));

type Libs = { auth: typeof import("@/lib/auth"); products: typeof import("@/lib/products"); enq: typeof import("@/lib/enquiries"); content: typeof import("@/lib/content"); uploads: typeof import("@/lib/uploads"); audit: typeof import("@/lib/audit") };
let L: Libs;
beforeAll(async () => {
  L = { auth: await import("@/lib/auth"), products: await import("@/lib/products"), enq: await import("@/lib/enquiries"), content: await import("@/lib/content"), uploads: await import("@/lib/uploads"), audit: await import("@/lib/audit") };
});

const input = (o: Partial<import("@/lib/products").ProductInput> = {}) => ({
  slug: "demo", name: "Demo", short_description: "Short", full_description: "", category_id: 1, product_url: null, demo_url: null,
  seo_title: null, seo_description: null, headline: null, cta_primary_label: null, cta_primary_href: null, cta_secondary_label: null, cta_secondary_href: null,
  status: "draft" as const, display_order: 5, features: ["A", "B"], benefits: [], useCases: [], faqs: [], blocks: [], captions: {}, ...o,
});
const noMedia = { addShots: [], removeShotIds: [] };

describe("authentication", () => {
  it("logs in, creates a session, rejects bad credentials, locks after repeated failures", async () => {
    await L.auth.createAdmin("Boss@Corp.com", "Boss", "super_admin", "correct horse battery");
    expect(await L.auth.login("boss@corp.com", "wrong")).toBeNull();
    expect(await L.auth.login("nobody@corp.com", "x")).toBeNull();
    const token = (await L.auth.login("boss@corp.com", "correct horse battery"))!;
    expect((await L.auth.adminByToken(token))?.email).toBe("boss@corp.com");
    for (let i = 0; i < 5; i++) await L.auth.login("boss@corp.com", "bad");
    expect(await L.auth.login("boss@corp.com", "correct horse battery")).toBeNull(); // locked
    expect(await L.auth.login("boss@corp.com", "correct horse battery", Date.now() + 16 * 60_000)).not.toBeNull();
  });
  it("expires and destroys sessions; deactivation kills sessions", async () => {
    await L.auth.createAdmin("a@corp.com", "A", "content_manager", "another long password");
    const t = (await L.auth.login("a@corp.com", "another long password"))!;
    expect(await L.auth.adminByToken(t, Date.now() + 9 * 3600_000)).toBeUndefined();
    await L.auth.destroySession(t);
    expect(await L.auth.adminByToken(t)).toBeUndefined();
    const t2 = (await L.auth.login("a@corp.com", "another long password"))!;
    const id = (await L.auth.listAdmins()).find((u) => u.email === "a@corp.com")!.id;
    await L.auth.setRoleActive(id, "content_manager", false);
    expect(await L.auth.adminByToken(t2)).toBeUndefined();
  });
  it("enforces the role matrix and keeps one super admin", async () => {
    expect(L.auth.can("content_manager", "enquiries")).toBe(false);
    expect(L.auth.can("enquiry_manager", "content")).toBe(false);
    expect(L.auth.can("content_manager", "users")).toBe(false);
    expect(L.auth.can("super_admin", "users")).toBe(true);
    const boss = (await L.auth.listAdmins()).find((u) => u.email === "boss@corp.com")!;
    await expect(L.auth.setRoleActive(boss.id, "super_admin", false)).rejects.toThrow(/Super Admin/);
  });
  it("rejects short passwords", async () => { await expect(L.auth.createAdmin("s@corp.com", "S", "super_admin", "short")).rejects.toThrow(); });
});

describe("rate limiter (database-backed)", () => {
  it("allows up to the limit per key and window, isolates keys, and recovers after the window", async () => {
    const { rateLimited } = await import("@/lib/rate-limit");
    const t = 1_000_000;
    for (let i = 0; i < 3; i++) expect(await rateLimited("k1", 3, 60_000, t + i)).toBe(false);
    expect(await rateLimited("k1", 3, 60_000, t + 10)).toBe(true);
    expect(await rateLimited("k2", 3, 60_000, t + 10)).toBe(false);
    expect(await rateLimited("k1", 3, 60_000, t + 61_000)).toBe(false);
  });
});

describe("products and public visibility", () => {
  it("drafts are hidden, publishing shows, unpublish and archive hide again", async () => {
    const { id } = await L.products.saveProduct(input(), noMedia);
    expect(await L.products.getPublishedBySlug("demo")).toBeUndefined();
    await L.products.setStatus(id, "published");
    expect((await L.products.getPublishedBySlug("demo"))?.features).toEqual(["A", "B"]);
    await L.products.setStatus(id, "draft");
    expect(await L.products.getPublishedBySlug("demo")).toBeUndefined();
    await L.products.setStatus(id, "archived");
    expect((await L.products.getPublishedProducts()).some((p) => p.slug === "demo")).toBe(false);
  });
  it("edits are visible, stale edits are rejected, duplicate slugs fail", async () => {
    const { id } = await L.products.saveProduct(input({ slug: "edit-me", status: "published" }), noMedia);
    const v = (await L.products.getProductById(id))!.version;
    await L.products.saveProduct(input({ slug: "edit-me", name: "Renamed", status: "published", features: ["Z"] }), noMedia, id, v);
    expect(await L.products.getPublishedBySlug("edit-me")).toMatchObject({ name: "Renamed", features: ["Z"] });
    await expect(L.products.saveProduct(input({ slug: "edit-me" }), noMedia, id, v)).rejects.toThrow(/changed by someone else/);
    await expect(L.products.saveProduct(input({ slug: "edit-me" }), noMedia)).rejects.toThrow(/unique|duplicate/i);
  });
  it("stores and returns FAQs in order, replacing them on edit", async () => {
    const { id } = await L.products.saveProduct(input({ slug: "faq", status: "published", faqs: [{ question: "Q1?", answer: "A1" }, { question: "Q2?", answer: "A2" }] }), noMedia);
    expect((await L.products.getPublishedBySlug("faq"))?.faqs.map((f) => f.question)).toEqual(["Q1?", "Q2?"]);
    const v = (await L.products.getProductById(id))!.version;
    await L.products.saveProduct(input({ slug: "faq", status: "published", faqs: [{ question: "Only", answer: "One" }] }), noMedia, id, v);
    expect((await L.products.getProductById(id))!.faqs).toEqual([{ question: "Only", answer: "One" }]);
  });
  it("deletes a product of any status, with its items, FAQs and media", async () => {
    const { id } = await L.products.saveProduct(input({ slug: "del", status: "published", faqs: [{ question: "Q", answer: "A" }] }), { addShots: ["https://res.cloudinary.com/demo/image/upload/v1/mathionix/s.webp"], removeShotIds: [] });
    const files = await L.products.deleteProduct(id);
    expect(files).toEqual(["https://res.cloudinary.com/demo/image/upload/v1/mathionix/s.webp"]);
    expect(await L.products.getProductById(id)).toBeUndefined();
    await expect(L.products.deleteProduct(id)).rejects.toThrow(/not found/);
  });
  it("stores page sections, captions, headline and CTA overrides; replaces blocks on edit", async () => {
    const shot = "https://res.cloudinary.com/demo/image/upload/v1/mathionix/p.webp";
    const { id } = await L.products.saveProduct(input({ slug: "rich", status: "published", headline: "Big headline", cta_primary_label: "Go", cta_primary_href: "/contact",
      blocks: [{ kind: "feature", title: "Contacts", body: "Manage", bullets: ["a", "b"], image_ref: "cover" }, { kind: "step", title: "Start", body: "", bullets: [], image_ref: "" }] }), { addShots: [shot], removeShotIds: [] });
    let p = (await L.products.getProductById(id))!;
    expect(p).toMatchObject({ headline: "Big headline", cta_primary_label: "Go", cta_secondary_label: null });
    expect(p.blocks.map((b) => [b.kind, b.title, b.bullets])).toEqual([["feature", "Contacts", ["a", "b"]], ["step", "Start", []]]);
    const sid = p.screenshots[0].id;
    await L.products.saveProduct(input({ slug: "rich", status: "published", blocks: [{ kind: "integration", title: "Only", body: "x", bullets: [], image_ref: String(sid) }], captions: { [sid]: "Dashboard: overview", 99999: "ignored" } }), noMedia, id, p.version);
    p = (await L.products.getProductById(id))!;
    expect(p.blocks).toHaveLength(1);
    expect(p.blocks[0]).toMatchObject({ kind: "integration", image_ref: String(sid) });
    expect(p.screenshots[0].caption).toBe("Dashboard: overview");
    const { blockImage } = await import("@/lib/product-images");
    expect(blockImage(p, String(sid))).toBe(shot);
    expect(blockImage(p, "424242")).toBeNull(); // dangling reference degrades to no image
    expect(blockImage(p, "")).toBeNull();
    await expect(L.products.saveProduct(input({ slug: "rich", blocks: [{ kind: "bogus" as never, title: "x", body: "", bullets: [], image_ref: "" }] }), noMedia, id, p.version)).rejects.toThrow();
  });
  it("splits 'Title: description' text and leaves plain text alone", async () => {
    const { splitFeature } = await import("@/lib/feature-text");
    expect(splitFeature("Lead Management: Capture and track leads")).toEqual({ title: "Lead Management", desc: "Capture and track leads" });
    expect(splitFeature("Operational visibility")).toEqual({ title: "Operational visibility", desc: "" });
    expect(splitFeature("Note: ".padEnd(90, "x"))).toMatchObject({ title: "Note" });
    expect(splitFeature(`${"x".repeat(70)}: too long to be a title`).desc).toBe("");
  });
  it("dashboard stats come from the database", async () => {
    const s = await L.products.dashboardStats();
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
  it("rejects unsafe links and over-long values", async () => {
    expect(L.content.isSafeLink("javascript:alert(1)")).toBe(false);
    expect(L.content.isSafeLink("//evil.com")).toBe(false);
    expect(L.content.isSafeLink("/contact")).toBe(true);
    expect(L.content.isSafeLink("https://x.com/a")).toBe(true);
    expect(Object.keys(L.content.validateContent({ cta_primary_href: "javascript:x", hero_title: "x".repeat(500) }).errors)).toEqual(["hero_title", "cta_primary_href"]);
  });
  it("saves content and returns it over defaults", async () => {
    const { values } = L.content.validateContent({ hero_title: "New title" });
    await L.content.saveContent(values);
    expect((await L.content.getContent()).hero_title).toBe("New title");
  });
  it("filters, searches (LIKE-escaped), updates status and neutralises CSV formulas", async () => {
    const base = { name: "=cmd()", email: "e@x.com", company: "100% Co", phone: "", product: "CRM" as const, message: "hi" };
    const id = await L.enq.createEnquiry(base);
    await L.enq.createEnquiry({ ...base, name: "Other", company: "Zed", product: "Both" });
    expect((await L.enq.listEnquiries({ search: "100%" })).total).toBe(1);
    expect((await L.enq.listEnquiries({ search: "%" })).total).toBe(1); // % is literal, not a wildcard
    expect((await L.enq.listEnquiries({ product: "Both" })).total).toBe(1);
    await L.enq.updateEnquiry(id, "contacted", "called");
    expect((await L.enq.listEnquiries({ status: "contacted" })).rows[0].notes).toBe("called");
    await expect(L.enq.updateEnquiry(id, "bogus" as never, "")).rejects.toThrow();
    expect(L.enq.toCsv(await L.enq.allEnquiries({ search: "100%" }))).toContain(`"'=cmd()"`);
  });
  it("records audit entries", async () => {
    await L.audit.audit(null, "test.action", "x");
    expect((await L.audit.recentAudit(1))[0].action).toBe("test.action");
  });
});
