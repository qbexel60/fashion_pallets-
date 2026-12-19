// Uploads the gallery photos to Cloudflare R2 and writes src/constants/gallery-images.json.
//
//   npm run upload-gallery -- "<photos folder>"
//
// The photos folder has one subfolder per gallery, picked by its leading number:
//   1 ... -> Pre-Orders     (one subfolder per product, e.g. "2026-07 Quilted chain shoulder bag",
//                            with every photo of the product numbered 1, 2, 3... ; 2 is its cover)
//   2 ... -> Real Pictures
//   3 ... -> Reviews
// Each photo is resized to a full-size image (max 1600px), a thumbnail (600px wide) and two smaller copies of the
// thumbnail for the grids (<hash>-s.webp, 320px wide, and <hash>-m.webp, 500px wide, for phones), all WebP.
// Files are named by their content, so running it again only uploads new photos, and any file of an older photo that
// is not in the bucket (a copy added to the site after that photo was uploaded). Newest photos come first.
//
// Each pre-order product folder becomes a gallery product. scripts/gallery-links.json has three parts:
//   "photos":      which product folder(s) each real picture and review shows,
//                  e.g. {"2 Real pictures/2026-09-04_0691.jpg": ["2026-07 Quilted chain shoulder bag"]}
//   "sameProduct": folders that are the same item pre-ordered again, shown as one product,
//                  e.g. {"2026-04 Women's breachlet pearl watch": "2026-05 Heart pearl bracelet watch"}
//   "hidden":      photos to leave out, e.g. ["1 Pre-order products/2026-08 Monogram shoulder bag/2.jpg"]
import { config } from 'dotenv';
config({ path: '.env.local' });

import { createHash } from 'crypto';
import { promises as fs } from 'fs';
import path from 'path';
import sharp from 'sharp';
import { HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

type Section = 'preOrdered' | 'real' | 'reviews';
type GalleryImage = { url: string; thumb: string; width: number; height: number; date?: string; products?: string[] };
type GalleryProduct = {
  id: string;
  name: string;
  /** Latest pre-order month */
  month: string;
  /** Every pre-order month, oldest first, when there is more than one */
  months?: string[];
  /** Names of the folders merged into this product */
  otherNames?: string[];
  /** IDs of the folders merged into this product, so their old links still work */
  aliases?: string[];
};
type Links = {
  photos?: Record<string, string[]>;
  sameProduct?: Record<string, string>;
  hidden?: string[];
};

const SECTION_BY_PREFIX: Record<string, Section> = { '1': 'preOrdered', '2': 'real', '3': 'reviews' };
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);
const OUT_FILE = path.join('src', 'constants', 'gallery-images.json');
const LINKS_FILE = path.join('scripts', 'gallery-links.json');

// "2026-07 Quilted chain shoulder bag" -> "2026-07-quilted-chain-shoulder-bag"
const productId = (folder: string) =>
  folder
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
const nameOf = (folder: string) => folder.replace(/^\d{4}-\d{2}\s+/, '');
const monthOf = (folder: string) => folder.match(/^\d{4}-\d{2}/)?.[0] ?? '';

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
  // A connection not made within 10 s fails (and is tried again, as any failed request is) instead of waiting for the
  // system's own timeout of 20 s or more. So does one that is made but then gets no answer for 60 s (a server or proxy
  // that holds it), instead of waiting forever. 60 s and not less: the system may take the whole of an upload at once
  // and send it on slowly, and the connection is quiet meanwhile.
  requestHandler: { connectionTimeout: 10_000, socketTimeout: 60_000 },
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

// The files already in the bucket's photo folders, listed once at the start: a run then checks each photo's four
// files without asking the bucket about each. Undefined if the bucket could not be listed: each file is then asked for.
let stored: Set<string> | undefined;
// Set once the bucket gave no answer at all (no connection, say): older photos are then kept as they were without
// asking about their files, which would take hours over a connection that hangs. New photos are still tried.
let unreachable: Error | undefined;
// A request to the bucket that got no answer: the SDK gives every failed request a $metadata, with the HTTP status if
// there was an answer. Other errors, such as a photo that cannot be decoded, have none.
const noAnswer = (e: unknown) => {
  const metadata = (e as { $metadata?: { httpStatusCode?: number } }).$metadata;
  return !!metadata && !metadata.httpStatusCode;
};

async function listStored() {
  const keys = new Set<string>();
  try {
    for (const section of Object.values(SECTION_BY_PREFIX)) {
      let token: string | undefined;
      do {
        const page = await s3.send(
          new ListObjectsV2Command({ Bucket: bucket, Prefix: `gallery/${section}/`, ContinuationToken: token }),
        );
        for (const object of page.Contents ?? []) if (object.Key) keys.add(object.Key);
        token = page.IsTruncated ? page.NextContinuationToken : undefined;
      } while (token);
    }
    stored = keys;
  } catch (e) {
    const message = (e as Error).message;
    if (noAnswer(e)) {
      unreachable = e as Error;
      console.log(`Could not reach the bucket (${message}): older photos are kept as they were, without checking them`);
    } else {
      console.log(`Could not list the bucket (${message}): asking for each file instead, which is slower`);
    }
  }
}

async function exists(key: string) {
  if (stored) return stored.has(key);
  try {
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch (e) {
    // Only "not found" means it is missing: any other error (no connection, say) stops the photo instead of having
    // all its files made again
    if ((e as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 404) return false;
    throw e;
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
  stored?.add(key);
}

function productFolder(sectionDir: string, file: string) {
  const folder = path.relative(sectionDir, path.dirname(file));
  return folder && folder !== '.' ? folder.split(path.sep)[0] : undefined;
}

// Newest first: folder and file names start with dates. Inside a pre-order product folder,
// 2 (the cover) and 1 come first, as before the rest of the post's photos were added,
// then 3, 4, 5... in the order they were posted.
function photoOrder(sectionDir: string) {
  const rank = (file: string) => {
    const n = Number(path.parse(file).name);
    return Number.isNaN(n) ? Infinity : n <= 2 ? -n : n;
  };
  return (a: string, b: string) => {
    const [relA, relB] = [path.relative(sectionDir, a), path.relative(sectionDir, b)];
    const folder = productFolder(sectionDir, a);
    if (folder && folder === productFolder(sectionDir, b)) {
      return rank(a) - rank(b) || relA.localeCompare(relB, undefined, { numeric: true });
    }
    return relB.localeCompare(relA, undefined, { numeric: true });
  };
}

// A 256-bit fingerprint of how a photo looks, to spot the same photo saved twice in different files
async function fingerprint(file: string) {
  const { data, info } = await sharp(file, { failOn: 'none' })
    .rotate()
    .flatten({ background: '#ffffff' })
    .grayscale()
    .resize(17, 16, { fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  let bits = '';
  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 16; col++) {
      const i = (row * 17 + col) * info.channels;
      bits += data[i] > data[i + info.channels] ? '1' : '0';
    }
  }
  return bits;
}
const looksSame = (a: string, b: string) => [...a].filter((bit, i) => bit !== b[i]).length <= 20;

// Sizes of photos already uploaded by an earlier run, so they aren't processed again
const known = new Map<string, { width: number; height: number }>();
// Photos of an earlier run whose files could not be checked or made this time: they stay in the gallery as they were
const notChecked: string[] = [];
// Photos being made, by section and content: a second file with the same bytes shares the first one's work, instead
// of making and uploading the same files again at the same time
const inFlight = new Map<string, Promise<GalleryImage>>();
// The photos folder, and a photo's path in it as messages and scripts/gallery-links.json give it
let root = '';
const rel = (file: string) => path.relative(root, file).split(path.sep).join('/');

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
  const id = `${section}/${hash}`;
  if (!inFlight.has(id)) inFlight.set(id, makeImage(section, file, original, hash));
  // A copy of its own: the caller adds the file's date and products
  return { ...(await inFlight.get(id)!) };
}

async function makeImage(section: Section, file: string, original: Buffer, hash: string): Promise<GalleryImage> {
  const fullKey = `gallery/${section}/${hash}.webp`;
  const thumbKey = `gallery/${section}/${hash}-thumb.webp`;
  // The site finds these by replacing the thumb's trailing -thumb.webp with -s.webp and -m.webp
  const smallKey = `gallery/${section}/${hash}-s.webp`;
  const mediumKey = `gallery/${section}/${hash}-m.webp`;
  const url = `${publicBase}/${fullKey}`;
  const thumb = `${publicBase}/${thumbKey}`;

  // Nothing is decoded until a file has to be made
  const image = sharp(original, { failOn: 'none' }).rotate(); // apply phone camera rotation
  const fullImage = () =>
    image
      .clone()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true });
  const copy = (width: number, quality: number) =>
    image.clone().resize({ width, withoutEnlargement: true }).webp({ quality }).toBuffer();
  // Makes each of the photo's files that is not in the bucket
  const upload = async (full?: Buffer) => {
    if (!(await exists(fullKey))) await put(fullKey, full ?? (await fullImage()).data);
    if (!(await exists(thumbKey))) await put(thumbKey, await copy(600, 75));
    if (!(await exists(smallKey))) await put(smallKey, await copy(320, 70));
    if (!(await exists(mediumKey))) await put(mediumKey, await copy(500, 70));
  };

  const size = known.get(url);
  if (size) {
    // Uploaded by an earlier run: it keeps its size, and only a file of it that is not in the bucket is made, such as
    // a copy the site started using after that run. The photo stays in the gallery as it was if that fails, and
    // without trying once the bucket gave no answer.
    if ([fullKey, thumbKey, smallKey, mediumKey].every((key) => stored?.has(key))) return { url, thumb, ...size };
    if (unreachable) notChecked.push(`${rel(file)}: ${unreachable.message}`);
    else {
      await upload().catch((e: Error) => {
        if (noAnswer(e)) unreachable ??= e;
        notChecked.push(`${rel(file)}: ${e.message}`);
      });
    }
    return { url, thumb, ...size };
  }
  const full = await fullImage();
  await upload(full.data);
  return { url, thumb, width: full.info.width, height: full.info.height };
}

async function main() {
  root = path.resolve(process.argv[2] ?? path.join('..', 'Fashion Palette BD photos'));
  const links: Links = JSON.parse(await fs.readFile(LINKS_FILE, 'utf8').catch(() => '{}'));
  const sameProduct = links.sameProduct ?? {};
  const hidden = new Set(links.hidden ?? []);
  // The folder a product is shown under, after merging the same item pre-ordered again
  const shownUnder = (folder: string) => {
    for (let hops = 0; hops < 10 && sameProduct[folder]; hops++) folder = sameProduct[folder];
    return folder;
  };
  const mergedIds = new Set(Object.keys(sameProduct).map((folder) => productId(shownUnder(folder))));

  await loadKnownSizes();
  await listStored();
  const result: Record<Section, GalleryImage[]> = { preOrdered: [], real: [], reviews: [] };
  const products = new Map<string, GalleryProduct>();
  const unknownLinks = new Set<string>();
  const fileOf = new Map<string, string>();
  let lookAlikes = 0;

  for (const entry of await fs.readdir(root, { withFileTypes: true })) {
    const section = entry.isDirectory() ? SECTION_BY_PREFIX[entry.name.trim()[0]] : undefined;
    if (!section) continue;
    const sectionDir = path.join(root, entry.name);

    const files = (await listImages(sectionDir)).filter((file) => !hidden.has(rel(file))).sort(photoOrder(sectionDir));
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
            fileOf.set(image.url, files[i]);
            const date = path.basename(files[i]).match(/^\d{4}-\d{2}-\d{2}/)?.[0];
            if (date) image.date = date;
            let folders: string[] = [];
            if (section === 'preOrdered') {
              const folder = productFolder(sectionDir, files[i]);
              if (folder) folders = [folder];
            } else {
              folders = links.photos?.[rel(files[i])] ?? [];
            }
            if (folders.length) image.products = [...new Set(folders.map((f) => productId(shownUnder(f))))];
            images[i] = image;
          } catch (e) {
            failed.push(`${rel(files[i])}: ${(e as Error).message}`);
          }
          if (++done % 100 === 0 || done === files.length) console.log(`  ${done}/${files.length}`);
        }
      }),
    );

    if (section === 'preOrdered') {
      for (const file of files) {
        const folder = productFolder(sectionDir, file);
        if (!folder) continue;
        const main = shownUnder(folder);
        const id = productId(main);
        const product = products.get(id) ?? { id, name: nameOf(main), month: monthOf(main) };
        products.set(id, product);
        if (folder === main) continue;
        product.aliases = [...new Set([...(product.aliases ?? []), productId(folder)])];
        product.months = [...new Set([...(product.months ?? [product.month]), monthOf(folder)])].sort();
        if (nameOf(folder).toLowerCase() !== product.name.toLowerCase()) {
          product.otherNames = [...new Set([...(product.otherNames ?? []), nameOf(folder)])];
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
    let kept = [...byUrl.values()];

    // A merged product often has the same supplier photo in each of its folders, saved a little
    // differently -> keep the newest one. Photos in one folder are never compared: they are
    // different shots of the item, such as each colour, and can look alike to the fingerprint.
    if (section === 'preOrdered' && mergedIds.size) {
      const printsBy = new Map<string, { folder?: string; print: string }[]>();
      const unique: GalleryImage[] = [];
      for (const img of kept) {
        const id = img.products?.length === 1 ? img.products[0] : undefined;
        if (!id || !mergedIds.has(id)) {
          unique.push(img);
          continue;
        }
        const file = fileOf.get(img.url)!;
        const folder = productFolder(sectionDir, file);
        const print = await fingerprint(file);
        const prints = printsBy.get(id) ?? [];
        if (prints.some((p) => p.folder !== folder && looksSame(p.print, print))) {
          lookAlikes++;
          continue;
        }
        printsBy.set(id, [...prints, { folder, print }]);
        unique.push(img);
      }
      kept = unique;
    }
    result[section] = kept;
    if (failed.length) console.log(`  ${failed.length} failed:\n   ` + failed.join('\n   '));
  }

  for (const product of products.values()) {
    if (!product.months) continue;
    product.month = product.months[product.months.length - 1];
    if (product.months.length < 2) delete product.months;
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
  if (notChecked.length) {
    console.log(
      `${notChecked.length} older photos kept as they were, but their files could not be checked or made ` +
        `(run it again later):\n   ` +
        notChecked.slice(0, 10).join('\n   ') +
        (notChecked.length > 10 ? `\n   and ${notChecked.length - 10} more` : ''),
    );
  }

  // Newest first, by the latest month each product was pre-ordered
  const productList = [...products.values()].sort((a, b) => b.month.localeCompare(a.month));
  const out = { products: productList, ...result };
  await fs.writeFile(OUT_FILE, JSON.stringify(out) + '\n');
  const linked = (s: Section) => result[s].filter((i) => i.products?.length).length;
  console.log(
    `\nWrote ${OUT_FILE}: ${products.size} products (${mergedIds.size} merged from more than one folder, ` +
      `${lookAlikes} repeated photos left out), preOrdered ${result.preOrdered.length}, ` +
      `real ${result.real.length} (${linked('real')} linked), reviews ${result.reviews.length} (${linked('reviews')} linked)`,
  );
}

main().catch((e) => {
  console.error('FAILED:', e?.message ?? e);
  process.exit(1);
});
