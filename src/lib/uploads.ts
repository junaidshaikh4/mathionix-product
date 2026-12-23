import { createHash } from "node:crypto";
import sharp from "sharp";
import { isStoredImage, publicIdOf } from "./image-url";

export const MAX_BYTES = 5 * 1024 * 1024;
const FOLDER = "mathionix";

function config() {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  if (!cloud || !key || !secret) throw new Error("Image storage is not configured.");
  return { cloud, key, secret };
}

/** Cloudinary signature: SHA-1 of the sorted "k=v&…" params followed by the API secret. */
function signed(params: Record<string, string>, key: string, secret: string) {
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&");
  return { ...params, api_key: key, signature: createHash("sha1").update(toSign + secret).digest("hex") };
}

async function call(cloud: string, action: "upload" | "destroy", body: FormData) {
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/${action}`, { method: "POST", body });
  if (!res.ok) throw new Error(`Cloudinary ${action} failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as { secure_url?: string; result?: string };
}

/** Validates by decoding (not by client MIME), strips metadata, re-encodes to WebP, uploads to Cloudinary. Returns the secure URL. */
export async function storeImage(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new Error("Image is larger than 5 MB.");
  let out: Buffer;
  try {
    const input = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 });
    const { format } = await input.metadata();
    if (format !== "jpeg" && format !== "png" && format !== "webp") throw new Error();
    out = await input.rotate().resize(2000, 2000, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch {
    throw new Error("Upload a valid JPG, PNG or WebP image.");
  }
  const { cloud, key, secret } = config();
  const form = new FormData();
  for (const [k, v] of Object.entries(signed({ folder: FOLDER, timestamp: String(Math.floor(Date.now() / 1000)) }, key, secret))) form.append(k, v);
  form.append("file", new Blob([new Uint8Array(out)], { type: "image/webp" }), "image.webp");
  try {
    const { secure_url } = await call(cloud, "upload", form);
    if (!isStoredImage(secure_url)) throw new Error("Unexpected Cloudinary response");
    return secure_url;
  } catch (e) {
    console.error("image upload failed", e);
    throw new Error("Image upload failed. Please try again.");
  }
}

/** Best-effort cleanup after a commit or failed save; failures are logged (a leftover asset is harmless, a lost record is not). */
export async function removeFiles(urls: (string | null | undefined)[]) {
  const ids = urls.filter(isStoredImage).map((u) => publicIdOf(u)!);
  if (ids.length === 0) return;
  const { cloud, key, secret } = config();
  await Promise.all(ids.map(async (public_id) => {
    const form = new FormData();
    for (const [k, v] of Object.entries(signed({ public_id, timestamp: String(Math.floor(Date.now() / 1000)) }, key, secret))) form.append(k, v);
    try {
      await call(cloud, "destroy", form);
    } catch (e) {
      console.error("image cleanup failed", public_id, e);
    }
  }));
}
