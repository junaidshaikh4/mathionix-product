import { z } from "zod";

export const PRODUCTS_OF_INTEREST = ["CRM", "AI Application", "Both"] as const;

const clean = (max: number) => z.string().trim().min(1, "Required").max(max, "Too long");

export const contactSchema = z.object({
  name: clean(100),
  email: z.string().trim().max(254).email("Enter a valid email address"),
  company: clean(150),
  phone: z
    .string()
    .trim()
    .max(30)
    .regex(/^[+\d][\d\s().-]{5,}$/, "Enter a valid phone number")
    .or(z.literal("")),
  product: z.enum(PRODUCTS_OF_INTEREST, { message: "Select a product" }),
  message: clean(2000),
});

export type ContactInput = z.infer<typeof contactSchema>;

// Server-only extras, never shown to users: honeypot and render timestamp.
export const submissionSchema = contactSchema.extend({
  website: z.string().max(200).optional(),
  renderedAt: z.number(),
});

export const MIN_FILL_MS = 3000;
