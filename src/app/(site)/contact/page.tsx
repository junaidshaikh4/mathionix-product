import { ContactForm } from "@/components/ContactForm";
import { getContent } from "@/lib/content";
import { pageMeta } from "@/lib/metadata";

export const metadata = pageMeta("Contact and Book a Demo", "Request a demo or send a business enquiry.", "/contact");

export default async function Contact() {
  const { contact_email } = await getContent();
  return (
    <section className="container page-head narrow">
      <h1>Book a demo</h1>
      <p className="lead">Tell us about your business and which product interests you.{contact_email && ` You can also email ${contact_email}.`}</p>
      <ContactForm />
    </section>
  );
}
