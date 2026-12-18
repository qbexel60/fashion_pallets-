import ShopPage from '@/components/products/ShopPage';

// The shop with the Stock tab open. Customers keep the address /products/list?tab=stock: next.config.ts
// rewrites it to this static page, so the HTML shows the Stock tab from the start. Rebuilt like ../page.tsx.
export const revalidate = 86400;

export default function StockProductsPage() {
  return <ShopPage initialTab="stock" />;
}
