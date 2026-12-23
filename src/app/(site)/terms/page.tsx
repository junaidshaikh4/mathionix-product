import { pageMeta } from "@/lib/metadata";

export const metadata = { ...pageMeta("Terms and Conditions", "Terms and Conditions for this website.", "/terms"), robots: { index: false } };

export default function Page() {
  return (
    <section className="container page-head narrow">
      <h1>Terms and Conditions</h1>
      <p>TODO(legal): this document must be written or approved by qualified counsel before launch. It is intentionally not drafted here.</p>
    </section>
  );
}
