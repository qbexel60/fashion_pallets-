// Uploads the gallery photos to Cloudflare R2 and writes src/constants/gallery-images.json.
//
//   npm run upload-gallery -- "<photos folder>"
//
// The photos folder has one subfolder per gallery, picked by its leading number:
//   1 ... -> Pre-Orders     (one subfolder per product, e.g. "2026-07 Quilted chain shoulder bag")
//   2 ... -> Real Pictures
//   3 ... -> Reviews
// Each photo is resized to a full-size image (max 1600px) and a thumbnail (600px wide), both WebP.
// Files are named by their content, so running it again only uploads new photos. Newest photos come first.
//
// Each pre-order product folder becomes a gallery product. scripts/gallery-links.json says which
// product(s) each real picture and review shows, e.g. {"2 Real pictures/2026-09-04_0691.jpg": ["2026-07 Quilted chain shoulder bag"]}.
import { config } from 'dotenv';
config({ path: '.env.local' });

import { createHash } from 'crypto';
import { promises as fs } from 'fs';
import path from 'path';
import sharp from 'sharp';
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

type Section = 'preOrdered' | 'real' | 'reviews';
type GalleryImage = { url: string; thumb: string; width: number; height: number; date?: string; products?: string[] };
type GalleryProduct = { id: string; name: string; month: string };

const SECTION_BY_PREFIX: Record<string, Section> = { '1': 'preOrdered', '2': 'real', '3': 'reviews' };
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);
const OUT_FILE = path.join('src', 'constants', 'gallery-images.json');
const LINKS_FILE = path.join('scripts', 'gallery-links.json');

// "2026-07 Quilted chain shoulder bag" -> "2026-07-quilted-chain-shoulder-bag"
const productId = (folder: string) =>
  folder.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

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

function productFolder(sectionDir: string, file: string) {
  const folder = path.relative(sectionDir, path.dirname(file));
  return folder && folder !== '.' ? folder.split(path.sep)[0] : undefined;
}

// Sizes of photos already uploaded by an earlier run, so they aren't processed again
const known = new Map<string, { width: number; height: number }>();

async function loadKnownSizes() {
  try {
    const previous: Record<string, unknown> = JSON.parse(await fs.readFile(OUT_FILE, 'utf8'));
    for (const value of Object.values(previous)) {
      if (!Array.isArray(value)) continue;
      for (const img of value as Partial<GalleryImage>[]) {
        if (img.url && img.width && img.height) known.set(img.url, { width: img.width, height: img.height });
      }
    }
  } catch {
    // First run
  }
}

async function processImage(section: Section, file: string): Promise<GalleryImage> {
  const original = await fs.readFile(file);
  const hash = createHash('sha1').update(original).digest('hex').slice(0, 16);
  const fullKey = `gallery/${section}/${hash}.webp`;
  const thumbKey = `gallery/${section}/${hash}-thumb.webp`;
  const url = `${publicBase}/${fullKey}`;
  const size = known.get(url);
  if (size) return { url, thumb: `${publicBase}/${thumbKey}`, ...size };

  const image = sharp(original, { failOn: 'none' }).rotate(); // apply phone camera rotation
  const full = await image.clone().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });

  if (!(await exists(fullKey))) await put(fullKey, full.data);
  if (!(await exists(thumbKey))) {
    const thumb = await image.clone().resize({ width: 600, withoutEnlargement: true }).webp({ quality: 75 }).toBuffer();
    await put(thumbKey, thumb);
  }

  return {
    url: `${publicBase}/${fullKey}`,
    thumb: `${publicBase}/${thumbKey}`,
    width: full.info.width,
    height: full.info.height,
  };
}

async function main() {
  const root = path.resolve(process.argv[2] ?? path.join('..', 'Fashion Palette BD photos'));
  const links: Record<string, string[]> = JSON.parse(await fs.readFile(LINKS_FILE, 'utf8').catch(() => '{}'));
  await loadKnownSizes();
  const result: Record<Section, GalleryImage[]> = { preOrdered: [], real: [], reviews: [] };
  const products = new Map<string, GalleryProduct>();
  const unknownLinks = new Set<string>();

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
            const image = await processImage(section, files[i]);
            const date = path.basename(files[i]).match(/^\d{4}-\d{2}-\d{2}/)?.[0];
            if (date) image.date = date;
            let folders: string[] = [];
            if (section === 'preOrdered') {
              const folder = productFolder(sectionDir, files[i]);
              if (folder) folders = [folder];
            } else {
              folders = links[path.relative(root, files[i]).split(path.sep).join('/')] ?? [];
            }
            if (folders.length) image.products = folders.map(productId);
            images[i] = image;
          } catch (e) {
            failed.push(`${path.relative(root, files[i])}: ${(e as Error).message}`);
          }
          if (++done % 100 === 0 || done === files.length) console.log(`  ${done}/${files.length}`);
        }
      }),
    );

    if (section === 'preOrdered') {
      for (const file of files) {
        const folder = productFolder(sectionDir, file);
        if (folder && !products.has(productId(folder))) {
          products.set(productId(folder), {
            id: productId(folder),
            name: folder.replace(/^\d{4}-\d{2}\s+/, ''),
            month: folder.match(/^\d{4}-\d{2}/)?.[0] ?? '',
          });
        }
      }
    }

    // Same photo twice -> keep one, with the products of both
    const byUrl = new Map<string, GalleryImage>();
    for (const img of images) {
      if (!img) continue;
      const seen = byUrl.get(img.url);
      if (!seen) byUrl.set(img.url, img);
      else if (img.products) seen.products = [...new Set([...(seen.products ?? []), ...img.products])];
    }
    result[section] = [...byUrl.values()];
    if (failed.length) console.log(`  ${failed.length} failed:\n   ` + failed.join('\n   '));
  }

  for (const section of ['real', 'reviews'] as const) {
    for (const img of result[section]) {
      const kept = (img.products ?? []).filter((id) => {
        if (!products.has(id)) unknownLinks.add(id);
        return products.has(id);
      });
      if (kept.length) img.products = kept;
      else delete img.products;
    }
  }
  if (unknownLinks.size) console.log(`Links to unknown product folders (ignored): ${[...unknownLinks].join(', ')}`);

  const out = { products: [...products.values()], ...result };
  await fs.writeFile(OUT_FILE, JSON.stringify(out) + '\n');
  const linked = (s: Section) => result[s].filter((i) => i.products?.length).length;
  console.log(
    `\nWrote ${OUT_FILE}: ${products.size} products, preOrdered ${result.preOrdered.length}, ` +
      `real ${result.real.length} (${linked('real')} linked), reviews ${result.reviews.length} (${linked('reviews')} linked)`,
  );
}

main().catch((e) => {
  console.error('FAILED:', e?.message ?? e);
  process.exit(1);
});
