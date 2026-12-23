import nodemailer from "nodemailer";
import type { ContactInput } from "./contact-schema";

export class MailNotConfigured extends Error {}

export async function sendEnquiry(d: ContactInput): Promise<void> {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, CONTACT_TO, CONTACT_FROM } = process.env;
  if (!SMTP_HOST || !CONTACT_TO || !CONTACT_FROM) throw new MailNotConfigured();

  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT ?? 587),
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  });
  // Plain text only: submitted content is never interpreted as HTML.
  await transport.sendMail({
    to: CONTACT_TO,
    from: CONTACT_FROM,
    replyTo: { name: d.name.replace(/[\r\n"]/g, " "), address: d.email },
    subject: `Website enquiry: ${d.product} — ${d.company}`.replace(/[\r\n]/g, " "),
    text: [`Name: ${d.name}`, `Email: ${d.email}`, `Company: ${d.company}`, `Phone: ${d.phone || "-"}`, `Product: ${d.product}`, "", d.message].join("\n"),
  });
}
