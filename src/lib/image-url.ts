// Client-safe helpers (no Node imports): used by public pages and the admin form.
const UPLOAD = /^https:\/\/res\.cloudinary\.com\/([^/]+)\/image\/upload\/(?:v\d+\/)?(.+)\.webp$/;

export const isStoredImage = (v: string | null | undefined): v is string => !!v && UPLOAD.test(v);
export const publicIdOf = (url: string) => UPLOAD.exec(url)?.[2];

/** Delivery URL with automatic format/quality and an optional max width. */
export const imageUrl = (url: string, width?: number) =>
  url.replace("/image/upload/", `/image/upload/f_auto,q_auto${width ? `,w_${width},c_limit` : ""}/`);
