import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

/**
 * File storage for transcripts, passports, letters.
 * Production: any S3-compatible bucket in an EU region (Scaleway, OVH, AWS eu-central-1...),
 * set S3_BUCKET, S3_REGION, S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY.
 * Development: files go to ./uploads on disk.
 * Files are never public: they are served only through /files/[id], which checks ownership.
 */
// 4 MB keeps uploads under Vercel's 4.5 MB request limit.
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const ALLOWED_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};

const s3Configured = () => !!process.env.S3_BUCKET;
let client: S3Client | undefined;
function s3() {
  client ??= new S3Client({
    region: process.env.S3_REGION ?? "eu-central-1",
    endpoint: process.env.S3_ENDPOINT,
    forcePathStyle: !!process.env.S3_ENDPOINT,
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "", secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "" },
  });
  return client;
}
const localDir = () => path.join(/*turbopackIgnore: true*/ process.cwd(), process.env.UPLOAD_DIR ?? "uploads");
const localPath = (key: string) => {
  const p = path.resolve(/*turbopackIgnore: true*/ localDir(), key);
  if (!p.startsWith(localDir() + path.sep)) throw new Error("Bad storage key");
  return p;
};

/** Checks type and size, stores the file, and returns its storage key. */
export async function saveFile(ownerId: string, file: File): Promise<{ key: string; contentType: string; size: number }> {
  if (!file || file.size === 0) throw new Error("Choose a file to upload");
  if (file.size > MAX_FILE_BYTES) throw new Error("The file is larger than 4 MB");
  const ext = ALLOWED_TYPES[file.type];
  if (!ext) throw new Error("Upload a PDF, JPG or PNG file");
  const key = `${ownerId}/${crypto.randomUUID()}.${ext}`;
  const body = Buffer.from(await file.arrayBuffer());
  if (s3Configured()) {
    await s3().send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key, Body: body, ContentType: file.type, ServerSideEncryption: process.env.S3_SSE === "AES256" ? "AES256" : undefined }));
  } else {
    if (process.env.NODE_ENV === "production" && !process.env.UPLOAD_DIR) throw new Error("File storage is not configured (S3_BUCKET)");
    await mkdir(path.dirname(localPath(key)), { recursive: true });
    await writeFile(localPath(key), body);
  }
  return { key, contentType: file.type, size: file.size };
}

export async function readFileBytes(key: string): Promise<Uint8Array> {
  if (s3Configured()) {
    const r = await s3().send(new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
    return await r.Body!.transformToByteArray();
  }
  return await readFile(localPath(key));
}

export async function deleteFile(key: string) {
  if (key.startsWith("pending/")) return;
  if (s3Configured()) await s3().send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
  else await rm(localPath(key), { force: true });
}
