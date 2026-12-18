import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { withoutRemovedImages } from '@/lib/placeholder';
import { parseProductInput } from '@/lib/product-input';

function refreshShopPages() {
  try {
    revalidatePath('/products/list');
    revalidatePath('/products');
  } catch {
    // In dev, revalidatePath can be a no-op; ignore errors
  }
}

// GET - List all products
export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const products = await prisma.product.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
    return NextResponse.json({ success: true, data: products.map(withoutRemovedImages) });
  } catch (error) {
    console.error('List products error:', error);
    return NextResponse.json({ error: 'Failed to load products' }, { status: 500 });
  }
}

// POST - Create new product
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

  const parsed = parseProductInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const { active, sortOrder, ...fields } = parsed.data;
    const product = await prisma.product.create({
      data: { ...fields, active: active ?? true, sortOrder: sortOrder ?? 0 },
    });

    refreshShopPages();
    return NextResponse.json({ success: true, data: product });
  } catch (error) {
    console.error('Create product error:', error);
    return NextResponse.json({ error: 'Failed to create product' }, { status: 500 });
  }
}
