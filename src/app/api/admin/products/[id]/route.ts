import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { deleteImagesFromR2, productImageUrls } from '@/lib/r2';
import { withoutRemovedImages } from '@/lib/placeholder';
import { isProductId, parseProductInput } from '@/lib/product-input';

type Params = { params: Promise<{ id: string }> };

const NOT_FOUND = { error: 'Product not found' };

function refreshShopPages() {
  try {
    revalidatePath('/products/list');
    revalidatePath('/products');
  } catch {
    // In dev, revalidatePath can be a no-op; ignore errors
  }
}

function isNotFound(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && (error.code === 'P2025' || error.code === 'P2023');
}

async function unauthorized() {
  try {
    await requireAdmin();
    return null;
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}

/**
 * Deletes images the product no longer uses, except the ones another product still shows.
 * deleteImagesFromR2 itself only ever deletes admin uploads, never gallery photos.
 */
async function deleteUnusedImages(productId: string, urls: unknown[]) {
  if (urls.length === 0) return;
  const others = await prisma.product.findMany({
    where: { id: { not: productId } },
    select: { imglink: true, moreImages: true },
  });
  const usedElsewhere = new Set(others.flatMap((p) => productImageUrls(p)));
  await deleteImagesFromR2(urls.filter((url) => !usedElsewhere.has(url as string)));
}

// GET - Get single product
export async function GET(_request: NextRequest, { params }: Params) {
  const denied = await unauthorized();
  if (denied) return denied;

  const { id } = await params;
  if (!isProductId(id)) return NextResponse.json(NOT_FOUND, { status: 404 });

  try {
    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) return NextResponse.json(NOT_FOUND, { status: 404 });
    return NextResponse.json({ success: true, data: withoutRemovedImages(product) });
  } catch (error) {
    console.error('Get product error:', error);
    return NextResponse.json({ error: 'Failed to load product' }, { status: 500 });
  }
}

// PUT - Update product
export async function PUT(request: NextRequest, { params }: Params) {
  const denied = await unauthorized();
  if (denied) return denied;

  const { id } = await params;
  if (!isProductId(id)) return NextResponse.json(NOT_FOUND, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  try {
    const previous = await prisma.product.findUnique({
      where: { id },
      select: { imglink: true, moreImages: true },
    });
    if (!previous) return NextResponse.json(NOT_FOUND, { status: 404 });

    const keep = productImageUrls(previous).filter((u): u is string => typeof u === 'string');
    const parsed = parseProductInput(body, keep);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

    const product = await prisma.product.update({ where: { id }, data: parsed.data });

    const stillUsed = new Set(productImageUrls(product));
    await deleteUnusedImages(
      id,
      productImageUrls(previous).filter((url) => !stillUsed.has(url)),
    );

    refreshShopPages();
    return NextResponse.json({ success: true, data: product });
  } catch (error) {
    if (isNotFound(error)) return NextResponse.json(NOT_FOUND, { status: 404 });
    console.error('Update product error:', error);
    return NextResponse.json({ error: 'Failed to update product' }, { status: 500 });
  }
}

// DELETE - Delete product
export async function DELETE(_request: NextRequest, { params }: Params) {
  const denied = await unauthorized();
  if (denied) return denied;

  const { id } = await params;
  if (!isProductId(id)) return NextResponse.json(NOT_FOUND, { status: 404 });

  try {
    const deleted = await prisma.product.delete({ where: { id } });
    await deleteUnusedImages(id, productImageUrls(deleted));

    refreshShopPages();
    return NextResponse.json({ success: true });
  } catch (error) {
    if (isNotFound(error)) return NextResponse.json(NOT_FOUND, { status: 404 });
    console.error('Delete product error:', error);
    return NextResponse.json({ error: 'Failed to delete product' }, { status: 500 });
  }
}
