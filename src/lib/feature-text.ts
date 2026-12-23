/** A feature may be written "Title: description" in the admin; anything without a colon is just a title. */
export function splitFeature(f: string): { title: string; desc: string } {
  const i = f.indexOf(": ");
  return i > 0 && i <= 60 ? { title: f.slice(0, i), desc: f.slice(i + 2) } : { title: f, desc: "" };
}
