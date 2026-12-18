import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { isR2Configured, uploadImageToR2 } from '@/lib/r2';

// Vercel rejects request bodies over 4.5 MB before they reach this route; the admin panel shrinks photos first.
const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']);

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('image');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No image provided' }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json({ error: 'Please choose a JPG, PNG, WebP, AVIF or GIF image.' }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'The image is too large. Please use one under 4 MB.' }, { status: 400 });
    }

    if (!isR2Configured()) {
      return NextResponse.json(
        { error: 'Image storage is not configured. Set the R2_* environment variables.' },
        { status: 500 },
      );
    }

    // Always the products folder: only that folder's files can be deleted again by the app.
    const url = await uploadImageToR2(file, 'products');
    return NextResponse.json({ success: true, url });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Failed to upload image' }, { status: 500 });
  }
}
