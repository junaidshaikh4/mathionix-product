import { imageUrl } from "@/lib/image-url";

/** Browser-style frame around a real screenshot. Renders nothing without an image (we never fake a UI). */
export function Frame({ file, alt, title, priority = false, solo = false }: { file: string | null | undefined; alt: string; title: string; priority?: boolean; solo?: boolean }) {
  if (!file) return null;
  return (
    <figure className={`frame ${solo ? "is-solo" : ""}`}>
      <div className="frame-bar" aria-hidden="true">
        <span className="frame-dots"><i /><i /><i /></span>
        <span className="frame-title">{title}</span>
      </div>
      <img src={imageUrl(file, 1600)} alt={alt} width={1600} height={1000} loading={priority ? "eager" : "lazy"} decoding="async" />
    </figure>
  );
}
