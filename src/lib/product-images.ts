import type { Product } from "./products";

/** Resolves a block's image_ref ("", "cover" or a screenshot id) to a stored image URL; dangling refs resolve to null. */
export function blockImage(p: Pick<Product, "cover" | "screenshots">, ref: string): string | null {
  if (!ref) return null;
  if (ref === "cover") return p.cover;
  return p.screenshots.find((s) => String(s.id) === ref)?.file ?? null;
}
