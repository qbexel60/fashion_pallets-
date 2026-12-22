'use client';

import { useState } from 'react';
import { useEscapeKey } from './overlay';
import ProductDetails from './ProductDetails';
import type { ShopProduct } from './shop';

/** The product's details on its own page, where only the full-screen photo needs closing. */
export default function ProductPageDetails({ product }: { product: ShopProduct }) {
  const [fullscreen, setFullscreen] = useState(false);
  useEscapeKey(fullscreen, () => setFullscreen(false));
  return <ProductDetails product={product} onPage fullscreen={fullscreen} setFullscreen={setFullscreen} />;
}
