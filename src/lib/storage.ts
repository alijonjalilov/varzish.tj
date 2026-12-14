import "server-only";
import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { randomBytes } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import sharp from "sharp";

/**
 * Storage abstraction.
 *  - "r2":    Cloudflare R2 (S3-compatible) — use in production.
 *  - "local": ./storage on disk, served by /media/[...key]. DEVELOPMENT ONLY:
 *             Railway's filesystem is ephemeral, files would be lost on redeploy.
 */
const driver = (process.env.STORAGE_DRIVER ?? "local") as "r2" | "local";
export const LOCAL_ROOT = path.join(process.cwd(), "storage");

let s3: S3Client | null = null;
function client() {
  if (!s3) {
    const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
    if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) throw new Error("R2 credentials are not configured");
    s3 = new S3Client({
      region: "auto",
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    });
  }
  return s3;
}

async function put(key: string, body: Buffer, contentType: string) {
  if (driver === "r2") {
    await client().send(new PutObjectCommand({
      Bucket: process.env.R2_BUCKET, Key: key, Body: body, ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }));
    return `${process.env.R2_PUBLIC_URL!.replace(/\/$/, "")}/${key}`;
  }
  const file = path.join(LOCAL_ROOT, key);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, body);
  return `/media/${key}`;
}

export async function deleteObject(key?: string | null) {
  if (!key) return;
  try {
    if (driver === "r2") await client().send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key }));
    else await fs.unlink(path.join(LOCAL_ROOT, key));
  } catch { /* already gone */ }
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 80 * 1024 * 1024;

/** Validates, compresses (max 1800px, WebP q82) and stores an image. */
export async function saveImage(file: File, folder: string) {
  if (!IMAGE_TYPES.includes(file.type)) throw new Error("Unsupported image type");
  if (file.size > MAX_IMAGE_BYTES) throw new Error("Image is too large");
  const input = Buffer.from(await file.arrayBuffer());
  const img = sharp(input, { failOn: "error" }).rotate();
  const out = await img.resize({ width: 1800, height: 1800, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  const key = `${folder}/${Date.now()}-${randomBytes(6).toString("hex")}.webp`;
  const url = await put(key, out.data, "image/webp");
  return { url, key, width: out.info.width, height: out.info.height };
}

export async function saveVideo(file: File, folder: string) {
  if (!VIDEO_TYPES.includes(file.type)) throw new Error("Unsupported video type");
  if (file.size > MAX_VIDEO_BYTES) throw new Error("Video is too large");
  const ext = file.type === "video/webm" ? "webm" : file.type === "video/quicktime" ? "mov" : "mp4";
  const key = `${folder}/${Date.now()}-${randomBytes(6).toString("hex")}.${ext}`;
  const url = await put(key, Buffer.from(await file.arrayBuffer()), file.type);
  return { url, key };
}
