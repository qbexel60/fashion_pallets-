// Removes ImgBB / Imgur image links from all products.
// Products whose main image is removed show the "No image yet" placeholder until a new one is uploaded.
//   npx tsx scripts/remove-old-images.ts          -> only shows what would change
//   npx tsx scripts/remove-old-images.ts --apply  -> makes the changes
import { config } from 'dotenv';
config({ path: '.env.local' });

const OLD_HOST = /^https?:\/\/([a-z0-9-]+\.)*(ibb\.co(\.com)?|imgur\.com|imgbb\.com)\//i;
const isOld = (u: unknown) => typeof u === 'string' && OLD_HOST.test(u.trim());

async function main() {
  const apply = process.argv.includes('--apply');
  const { default: prisma } = await import('../src/lib/prisma');

  const products = await prisma.product.findMany({
    select: { id: true, name: true, imglink: true, moreImages: true },
  });

  let changed = 0;
  let removedImages = 0;
  for (const p of products) {
    const more = Array.isArray(p.moreImages) ? p.moreImages : [];
    const keptMore = more.filter((u) => !isOld(u));
    const mainOld = isOld(p.imglink);
    const removed = (mainOld ? 1 : 0) + (more.length - keptMore.length);
    if (removed === 0) continue;

    changed++;
    removedImages += removed;
    console.log(`- ${p.name}: removing ${removed} image(s)`);
    if (apply) {
      await prisma.product.update({
        where: { id: p.id },
        data: {
          imglink: mainOld ? '' : p.imglink,
          moreImages: keptMore,
        },
      });
    }
  }

  if (apply && changed > 0) {
    // Clear the cached product list so the site shows the change right away
    const { invalidateProductsCache } = await import('../src/lib/products');
    await invalidateProductsCache();
    console.log('Product cache cleared.');
  }

  console.log(
    `\n${products.length} products checked, ${changed} affected, ${removedImages} old image links ${apply ? 'removed' : 'would be removed'}.`,
  );
  if (!apply && changed > 0) console.log('Run again with --apply to make the changes.');
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error('FAILED:', e?.message ?? e);
  process.exit(1);
});
