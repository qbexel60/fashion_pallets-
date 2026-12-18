import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { isProductId } from '@/lib/product-input';

type ReorderItem = {
  id: string;
  sortOrder: number;
};

const MAX_ITEMS = 2000;

function isReorderItem(item: unknown): item is ReorderItem {
  if (!item || typeof item !== 'object') return false;
  const { id, sortOrder } = item as Record<string, unknown>;
  return typeof id === 'string' && isProductId(id) && Number.isInteger(sortOrder);
}

// Saves the order of all products at once: either every product gets its new place, or none does.
export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const items = (body as { items?: unknown } | null)?.items;
  if (!Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: 'No items provided' }, { status: 400 });
  }
  if (items.length > MAX_ITEMS || !items.every(isReorderItem)) {
    return NextResponse.json({ error: 'Invalid item format' }, { status: 400 });
  }

  try {
    // updateMany does not fail for a product deleted in the meantime.
    await prisma.$transaction(
      items.map((item) => prisma.product.updateMany({ where: { id: item.id }, data: { sortOrder: item.sortOrder } })),
    );

    try {
      revalidatePath('/products/list');
      revalidatePath('/products');
    } catch {
      // ignore in dev
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Reorder products error:', error);
    return NextResponse.json({ error: 'Failed to save the order. Please try again.' }, { status: 500 });
  }
}

export const PUT = POST;
