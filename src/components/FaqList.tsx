import type { Faq } from "@/lib/products";

export function FaqList({ items }: { items: Faq[] }) {
  if (items.length === 0) return null;
  return (
    <div className="faq">
      {items.map((f, i) => (
        <details key={`${i}-${f.question}`}>
          <summary>{f.question}</summary>
          <p>{f.answer}</p>
        </details>
      ))}
    </div>
  );
}
