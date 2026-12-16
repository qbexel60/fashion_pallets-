// Uploads a tiny test image to R2, checks it loads from the public URL, then deletes it.
// Run: npx tsx scripts/test-r2.ts
import { config } from 'dotenv';
config({ path: '.env.local' });

async function main() {
  const { isR2Configured, uploadImageToR2, deleteImagesFromR2 } = await import('../src/lib/r2');
  if (!isR2Configured()) throw new Error('R2 is not configured in .env.local');

  // 1x1 PNG
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
    'base64',
  );
  const file = new File([png], 'test.png', { type: 'image/png' });

  const url = await uploadImageToR2(file, 'test');
  console.log('1. Uploaded:', url);

  let res = await fetch(url);
  console.log('2. Public URL status:', res.status, res.headers.get('content-type'));

  const deleted = await deleteImagesFromR2([url]);
  console.log('3. Deleted objects:', deleted);

  res = await fetch(`${url}?after-delete=${Date.now()}`);
  console.log('4. Public URL after delete:', res.status);
}

main().catch((e) => {
  console.error('FAILED:', e?.name, e?.message);
  process.exit(1);
});
