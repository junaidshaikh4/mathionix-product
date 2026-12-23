import { imageUrl } from "@/lib/image-url";

const srcSet = (f: string) => [800, 1200, 1800].map((w) => `${imageUrl(f, w)} ${w}w`).join(", ");

/** Browser-style window around a real screenshot. Fixed aspect-ratio box (CSS) + width/height attributes: no layout shift. */
export function Win({ file, alt, title, className, eager = false, sizes = "(max-width: 700px) 92vw, 78vw" }: { file: string; alt: string; title: string; className: string; eager?: boolean; sizes?: string }) {
  return (
    <figure className={`win ${className}`}>
      <div className="frame-bar" aria-hidden="true"><span className="frame-dots"><i /><i /><i /></span><span className="frame-title">{title}</span></div>
      <img src={imageUrl(file, 1200)} srcSet={srcSet(file)} sizes={sizes} alt={alt} width={1600} height={761}
        loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" />
    </figure>
  );
}
