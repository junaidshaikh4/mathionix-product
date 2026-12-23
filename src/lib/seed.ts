// Initial content for an empty database only. After first run, products are managed in /admin.
export const SEED_PRODUCTS = [
  {
    slug: "crm", name: "CRM Platform", category: "CRM",
    headline: "CRM – Sales, Marketing & Customer Management Platform",
    short: "An all-in-one CRM platform to manage customer relationships, generate leads, streamline sales and marketing, and track business performance from one centralized workspace.",
    full: "A business-focused CRM that helps companies manage their customers, business operations and workflows in one place.",
    feature: [
      "Contact Management: Organize and manage customer and prospect information in one centralized database.",
      "Company Management: Manage company profiles, business information, associated contacts, and relationships.",
      "Lead Management: Capture, qualify, assign, and track leads throughout the sales journey.",
    ],
    benefit: ["One shared record of every customer", "Clearer view of operations", "Less time spent coordinating work"],
    use_case: ["Customer information spread across tools and people", "Workflows that depend on manual follow-up", "Limited visibility into day-to-day operations"],
  },
  {
    slug: "ai-application", name: "AI Application", category: "AI Application",
    short: "Practical AI capabilities that help teams work more efficiently.",
    full: "An AI-powered application that brings intelligent capabilities to business work, aimed at improving efficiency.",
    feature: ["AI-powered capabilities", "Intelligent workflows", "Automation opportunities", "AI-assisted productivity", "Practical business applications"],
    benefit: ["Less manual effort on routine tasks", "AI applied to concrete business needs", "Straightforward to evaluate with our team"],
    use_case: ["Repetitive work that consumes skilled time", "Information that is hard to find and use", "Uncertainty about where AI is genuinely useful"],
  },
];
