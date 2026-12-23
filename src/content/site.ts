// Static, code-owned content. Editable content lives in the database (see src/lib/content.ts).
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const principles = [
  { title: "Built around real requirements", body: "We start from how businesses actually operate, then build only what supports it." },
  { title: "Maintainable architecture", body: "Clear structure and tested code, so products stay reliable as they change." },
  { title: "Security-conscious engineering", body: "Security is part of design and review, not a final step." },
  { title: "Practical user experience", body: "Interfaces that are clear and quick to learn, without unnecessary complexity." },
  { title: "Scalable technology", body: "Foundations chosen to grow with the organizations that use them." },
  { title: "Continuous improvement", body: "Products are maintained and refined over time." },
];

export const security = [
  { title: "Application security", body: "Input validation, output encoding and dependency review as part of development." },
  { title: "Data protection", body: "Customer data is handled on a need-to-know basis." },
  { title: "Access control", body: "Users see only what their role allows." },
  { title: "Authentication", body: "Authenticated access to product data." },
  { title: "Secure API communication", body: "Traffic is served over HTTPS." },
  { title: "Reliability and maintenance", body: "Ongoing maintenance and updates. We make no certification or compliance claims that have not been independently verified." },
];

export const workSteps = [
  { title: "Understand the requirement", body: "We start from how the business actually operates, and build only what supports it." },
  { title: "Design for maintainability", body: "Clear structure and tested code, so the product stays reliable as it changes." },
  { title: "Build with security in review", body: "Security is part of design and code review, not a final step." },
  { title: "Maintain and improve", body: "Products are maintained and refined over time." },
];
