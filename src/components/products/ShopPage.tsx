import { getProducts } from '@/lib/products';
import ProductsList from './ProductsList';
import { isPreOrder } from './shop';

/**
 * The shop with one tab open: every shown product, split into the Pre-Order and Stock lists. It renders when the
 * site is built and when the admin changes a product (ISR), not on every visit. Both lists are sent, so switching
 * tabs in the browser is instant.
 */
export default async function ShopPage({ initialTab }: { initialTab: 'pre-order' | 'stock' }) {
  const products = await getProducts();
  const preOrderProducts = products.filter((product) => isPreOrder(product.type));
  const stockProducts = products.filter((product) => !isPreOrder(product.type));

  return (
    <div className="font-sans">
      <div className="container mx-auto px-4 py-10 md:py-14">
        {/* Client component handles tab switching without refetching */}
        <ProductsList preOrderProducts={preOrderProducts} stockProducts={stockProducts} initialTab={initialTab} />
      </div>
    </div>
  );
}
