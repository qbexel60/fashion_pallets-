import { DeleteObjectsCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { randomUUID } from 'crypto';

// Cloudflare R2 image storage.
// Needs these environment variables (in .env.local locally, and in Vercel):
//   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, R2_PUBLIC_URL
// R2_PUBLIC_URL is the bucket's public address, e.g. https://pub-xxxx.r2.dev or https://images.example.com

let client: S3Client | null = null;

export function isR2Configured() {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    process.env.R2_BUCKET_NAME &&
    process.env.R2_PUBLIC_URL,
  );
}

function getClient() {
  if (!client) {
    client = new S3Client({
      region: 'auto',
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID!,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
      },
    });
  }
  return client;
}

function publicBase() {
  return process.env.R2_PUBLIC_URL!.replace(/\/+$/, '');
}

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
};

/** Uploads an image to R2 and returns its public URL. */
export async function uploadImageToR2(file: File, folder = 'products') {
  const ext = EXTENSIONS[file.type] ?? 'jpg';
  const safeFolder = folder.replace(/[^a-z0-9/_-]/gi, '').replace(/^\/+|\/+$/g, '') || 'products';
  const key = `${safeFolder}/${randomUUID()}.${ext}`;

  await getClient().send(
    new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: key,
      Body: Buffer.from(await file.arrayBuffer()),
      ContentType: file.type,
      CacheControl: 'public, max-age=31536000, immutable',
    }),
  );

  return `${publicBase()}/${key}`;
}

/** Returns the R2 object key for a URL in our bucket, or null for any other URL. */
export function r2KeyFromUrl(url: unknown): string | null {
  if (typeof url !== 'string' || !isR2Configured()) return null;
  const prefix = `${publicBase()}/`;
  if (!url.startsWith(prefix)) return null;
  const key = decodeURIComponent(url.slice(prefix.length).split(/[?#]/)[0]);
  return key && !key.includes('..') ? key : null;
}

// Folders the app itself uploads to. Only files in these can ever be deleted by the app, so the gallery's
// photos and videos (which products may also show) are never removed by editing or deleting a product.
// test/ is used by scripts/test-r2.ts.
const DELETABLE_FOLDERS = ['products/', 'test/'];

/** True for keys the app may delete: its own uploads, never gallery files. */
export function isDeletableKey(key: string) {
  return DELETABLE_FOLDERS.some((folder) => key.startsWith(folder));
}

/**
 * Deletes the given images from R2. URLs that are not in our bucket, and files outside the app's own upload
 * folders, are ignored. Never throws.
 */
export async function deleteImagesFromR2(urls: unknown[]) {
  const keys = [
    ...new Set(urls.map(r2KeyFromUrl).filter((k): k is string => Boolean(k) && isDeletableKey(k as string))),
  ];
  if (keys.length === 0) return 0;
  try {
    await getClient().send(
      new DeleteObjectsCommand({
        Bucket: process.env.R2_BUCKET_NAME,
        Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
      }),
    );
    return keys.length;
  } catch (error) {
    console.error('R2 delete error:', error);
    return 0;
  }
}

/** All image URLs a product uses (main image + additional images). */
export function productImageUrls(product: { imglink?: unknown; moreImages?: unknown } | null | undefined) {
  if (!product) return [] as unknown[];
  const more = Array.isArray(product.moreImages) ? product.moreImages : [];
  return [product.imglink, ...more];
}
