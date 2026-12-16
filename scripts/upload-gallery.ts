// Uploads the gallery photos to Cloudflare R2 and writes src/constants/gallery-images.json.
//
//   npm run upload-gallery -- "<photos folder>"
//
// The photos folder has one subfolder per gallery, picked by its leading number:
//   1 ... -> Pre-Orders     (may contain one subfolder per product; its name is used as the caption)
//   2 ... -> Real Pictures
//   3 ... -> Reviews
// Each photo is resized to a full-size image (max 1600px) and a thumbnail (600px wide), both WebP.
// Files are named by their content, so running it again only uploads new photos. Newest photos come first.
import { config } from 'dotenv';
config({ path: '.env.local' });

import { createHash } from 'crypto';
import { promises as fs } from 'fs';
import path from 'path';
import sharp from 'sharp';
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

type Section = 'preOrdered' | 'real' | 'reviews';
type GalleryImage = { name: string; url: string; thumb: string; width: number; height: number };

const SECTION_BY_PREFIX: Record<string, Section> = { '1': 'preOrdered', '2': 'real', '3': 'reviews' };
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);
const OUT_FILE = path.join('src', 'constants', 'gallery-images.json');

for (const k of ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME', 'R2_PUBLIC_URL']) {
  if (!process.env[k]) throw new Error(`${k} is missing in .env.local`);
}
const bucket = process.env.R2_BUCKET_NAME!;
const publicBase = process.env.R2_PUBLIC_URL!.replace(/\/+$/, '');
const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
});

async function listImages(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listImages(full)));
    else if (IMAGE_EXT.has(path.extname(entry.name).toLowerCase())) out.push(full);
  }
  return out;
}

async function exists(key: string) {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch {
    return false;
  }
}

async function put(key: string, body: Buffer) {
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: 'image/webp',
      CacheControl: 'public, max-age=31536000, immutable',
    }),
  );
}

function caption(section: Section, sectionDir: string, file: string) {
  if (section === 'preOrdered') {
    const folder = path.relative(sectionDir, path.dirname(file));
    // "2022-07 Imported bag collection Jul 2022" -> "Imported bag collection Jul 2022"
    if (folder && folder !== '.') return folder.split(path.sep)[0].replace(/^\d{4}-\d{2}\s+/, '');
    return 'Pre-order product';
  }
  return section === 'real' ? 'Real picture of a pre-ordered product' : 'Customer review';
}

async function processImage(section: Section, sectionDir: string, file: string): Promise<GalleryImage> {
  const original = await fs.readFile(file);
  const hash = createHash('sha1').update(original).digest('hex').slice(0, 16);
  const fullKey = `gallery/${section}/${hash}.webp`;
  const thumbKey = `gallery/${section}/${hash}-thumb.webp`;

  const image = sharp(original, { failOn: 'none' }).rotate(); // apply phone camera rotation
  const full = await image.clone().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });

  if (!(await exists(fullKey))) await put(fullKey, full.data);
  if (!(await exists(thumbKey))) {
    const thumb = await image.clone().resize({ width: 600, withoutEnlargement: true }).webp({ quality: 75 }).toBuffer();
    await put(thumbKey, thumb);
  }

  return {
    name: caption(section, sectionDir, file),
    url: `${publicBase}/${fullKey}`,
    thumb: `${publicBase}/${thumbKey}`,
    width: full.info.width,
    height: full.info.height,
  };
}

async function main() {
  const root = path.resolve(process.argv[2] ?? path.join('..', 'Fashion Palette BD photos'));
  const result: Record<Section, GalleryImage[]> = { preOrdered: [], real: [], reviews: [] };

  for (const entry of await fs.readdir(root, { withFileTypes: true })) {
    const section = entry.isDirectory() ? SECTION_BY_PREFIX[entry.name.trim()[0]] : undefined;
    if (!section) continue;
    const sectionDir = path.join(root, entry.name);

    // Newest first: folder/file names start with dates
    const files = (await listImages(sectionDir)).sort((a, b) =>
      path.relative(sectionDir, b).localeCompare(path.relative(sectionDir, a), undefined, { numeric: true }),
    );
    console.log(`${entry.name} -> ${section}: ${files.length} photos`);

    const images: GalleryImage[] = new Array(files.length);
    let next = 0;
    let done = 0;
    const failed: string[] = [];
    await Promise.all(
      Array.from({ length: 6 }, async () => {
        while (next < files.length) {
          const i = next++;
          try {
            images[i] = await processImage(section, sectionDir, files[i]);
          } catch (e) {
            failed.push(`${path.relative(root, files[i])}: ${(e as Error).message}`);
          }
          if (++done % 50 === 0 || done === files.length) console.log(`  ${done}/${files.length}`);
        }
      }),
    );

    // Same photo twice in a folder -> keep one
    const seen = new Set<string>();
    result[section] = images.filter((img) => img && !seen.has(img.url) && seen.add(img.url));
    if (failed.length) console.log(`  ${failed.length} failed:\n   ` + failed.join('\n   '));
  }

  await fs.writeFile(OUT_FILE, JSON.stringify(result, null, 1) + '\n');
  console.log(
    `\nWrote ${OUT_FILE}: preOrdered ${result.preOrdered.length}, real ${result.real.length}, reviews ${result.reviews.length}`,
  );
}

main().catch((e) => {
  console.error('FAILED:', e?.message ?? e);
  process.exit(1);
});
