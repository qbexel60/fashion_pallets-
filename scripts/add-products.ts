// Puts products on the shop from a JSON list, with the photos the gallery already has for them.
//
//   npm run add-products -- scripts/ad-products.json
//
// Each entry names its gallery product id ("gallery"): the shop product gets every pre-order photo
// of that product, in the gallery's order (the cover first), straight from the gallery's R2 copies,
// so nothing is uploaded. Run `npm run upload-gallery` first when a product's folder has new photos.
// "sections" takes the photos from those gallery sections instead, in that order, e.g. ["preOrdered", "real"]
// for a stock product, and "cover" puts those gallery photo URLs first (the first is the shop photo).
// "photos" keeps only the first that many (the gallery lists the newest pre-order's photos first).
// A product whose name and type (pre-order or stock) are already on the shop is updated (photos, price,
// details), keeping its quantity, so a stock product never changes the pre-order product of the same name.
import { config } from 'dotenv';
config({ path: '.env.local' });

import { promises as fs } from 'fs';
import { PrismaClient } from '@prisma/client';

type Section = 'preOrdered' | 'real' | 'reviews';

type Entry = {
  gallery: string;
  sections?: Section[];
  cover?: string[];
  photos?: number;
  name: string;
  description: string;
  price: number;
  offerPrice?: number;
  variants?: Record<string, string[]>;
  quantity?: number;
  type?: 'pre-order' | 'stock';
  deliveryTime?: string;
};

type GalleryFile = Record<Section, { url: string; products?: string[] }[]>;

const GALLERY_FILE = 'src/constants/gallery-images.json';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing in .env.local');
const prisma = new PrismaClient();

async function main() {
  const listFile = process.argv[2];
  if (!listFile) throw new Error('Give the JSON list, e.g. npm run add-products -- scripts/ad-products.json');
  const entries: Entry[] = JSON.parse(await fs.readFile(listFile, 'utf8'));
  const gallery: GalleryFile = JSON.parse(await fs.readFile(GALLERY_FILE, 'utf8'));

  for (const e of entries) {
    const fromSections = (e.sections ?? ['preOrdered'])
      .flatMap((section) => gallery[section])
      .filter((img) => img.products?.includes(e.gallery))
      .map((img) => img.url);
    const urls = [...new Set([...(e.cover ?? []), ...fromSections])].slice(0, e.photos);
    if (urls.length === 0) throw new Error(`No gallery photos for "${e.gallery}" (${e.name})`);

    const data = {
      name: e.name,
      description: e.description,
      variants: e.variants ?? {},
      imglink: urls[0],
      moreImages: urls.slice(1),
      price: e.price,
      offerPrice: e.offerPrice ?? null,
      type: e.type ?? 'pre-order',
      deliveryTime: e.deliveryTime ?? '30 days',
    };

    const existing = await prisma.product.findFirst({ where: { name: e.name, type: data.type } });
    if (existing) {
      await prisma.product.update({ where: { id: existing.id }, data });
      console.log(`updated ${e.name} (${urls.length} photos) id=${existing.id}`);
    } else {
      const product = await prisma.product.create({ data: { ...data, quantity: e.quantity ?? 50, active: true } });
      console.log(`added   ${e.name} (${urls.length} photos) id=${product.id}`);
    }
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
