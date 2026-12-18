import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { deleteImagesFromR2, productImageUrls } from '@/lib/r2';
import prisma from '@/lib/prisma';

// Deletes images that were uploaded but are not saved on any product
// (e.g. uploaded in the form, then removed before saving).
// Images still used by a product are never deleted here; they are cleaned up
// when the product is saved without them or deleted. Gallery files are never deleted
// (deleteImagesFromR2 only touches the app's own upload folders).
export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { urls } = (await request.json()) as { urls?: unknown };
    if (!Array.isArray(urls) || urls.length === 0) {
      return NextResponse.json({ error: 'No urls provided' }, { status: 400 });
    }
    if (urls.length > 100) {
      return NextResponse.json({ error: 'Too many urls' }, { status: 400 });
    }

    const stringUrls = urls.filter((u): u is string => typeof u === 'string');
    const products = await prisma.product.findMany({ select: { imglink: true, moreImages: true } });
    const used = new Set(products.flatMap((p) => productImageUrls(p)));
    const deleted = await deleteImagesFromR2(stringUrls.filter((u) => !used.has(u)));

    return NextResponse.json({ success: true, deleted });
  } catch (error) {
    console.error('Delete image error:', error);
    return NextResponse.json({ error: 'Failed to delete image' }, { status: 500 });
  }
}
