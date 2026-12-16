// Adds products to the website from a JSON list, with their photos from the photos folder.
//
//   npm run add-products -- scripts/ad-products.json
//
// Each entry names a product folder inside "1 Pre-order products"; its photos are resized
// (max 1600px, WebP), uploaded to R2 and used in file-name order (the first is the main image).
// A product whose name is already on the site is skipped, so running it again adds only new ones.
import { config } from 'dotenv';
config({ path: '.env.local' });

import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import path from 'path';
import sharp from 'sharp';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { PrismaClient } from '@prisma/client';

type Entry = {
  folder: string;
  name: string;
  description: string;
  price: number;
  offerPrice?: number;
  variants?: Record<string, string[]>;
  quantity?: number;
  type?: 'pre-order' | 'stock';
  deliveryTime?: string;
};

const PHOTOS_DIR = path.resolve('..', 'Fashion Palette BD photos', '1 Pre-order products');
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);

for (const k of ['DATABASE_URL', 'R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME', 'R2_PUBLIC_URL']) {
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
const prisma = new PrismaClient();

async function uploadPhoto(file: string) {
  const body = await sharp(file).rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  const key = `products/${randomUUID()}.webp`;
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: 'image/webp',
      CacheControl: 'public, max-age=31536000, immutable',
    }),
  );
  return `${publicBase}/${key}`;
}

async function main() {
  const listFile = process.argv[2];
  if (!listFile) throw new Error('Give the JSON list, e.g. npm run add-products -- scripts/ad-products.json');
  const entries: Entry[] = JSON.parse(await fs.readFile(listFile, 'utf8'));

  for (const e of entries) {
    if (await prisma.product.findFirst({ where: { name: e.name } })) {
      console.log(`skip  ${e.name} (already on the site)`);
      continue;
    }
    const dir = path.join(PHOTOS_DIR, e.folder);
    const photos = (await fs.readdir(dir))
      .filter((f) => IMAGE_EXT.has(path.extname(f).toLowerCase()))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .map((f) => path.join(dir, f));
    if (photos.length === 0) throw new Error(`No photos in ${dir}`);

    const urls = [];
    for (const p of photos) urls.push(await uploadPhoto(p));

    const product = await prisma.product.create({
      data: {
        name: e.name,
        description: e.description,
        variants: e.variants ?? {},
        imglink: urls[0],
        moreImages: urls.length > 1 ? urls.slice(1) : undefined,
        quantity: e.quantity ?? 50,
        price: e.price,
        offerPrice: e.offerPrice ?? null,
        type: e.type ?? 'pre-order',
        deliveryTime: e.deliveryTime ?? '30 days',
        active: true,
      },
    });
    console.log(`added ${e.name} (${urls.length} photos) id=${product.id}`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
