import React from 'react';
import { getProducts } from '@/lib/products';
import ProductsList from '@/components/products/ProductsList';
import { isPreOrder } from '@/components/products/shop';

// A static page (ISR): rebuilt once a day, and right after every product change in the admin
// (the admin API calls revalidatePath('/products/list')). If a rebuild fails, the last good copy
// keeps being served. The tab in the address (?tab=stock) is picked in the browser by
// ProductsList, so this page must not read searchParams: that would render it on every visit.
export const revalidate = 86400;

export default async function ProductsListPage() {
  const products = await getProducts();
  const preOrderProducts = products.filter((product) => isPreOrder(product.type));
  const stockProducts = products.filter((product) => !isPreOrder(product.type));

  return (
    <div className="font-sans">
      <div className="container mx-auto px-4 py-10 md:py-14">
        {/* Client component handles tab switching without refetching */}
        <ProductsList preOrderProducts={preOrderProducts} stockProducts={stockProducts} />
      </div>
    </div>
  );
}
