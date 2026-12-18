import ShopPage from '@/components/products/ShopPage';

// A static page (ISR): rebuilt once a day, and right after every product change in the admin
// (refreshShopPages in lib/products.ts). If a rebuild fails, the last good copy keeps being served.
// It must not read searchParams, which would render it on every visit: /products/list?tab=stock is
// served by ./stock/page.tsx (rewrite in next.config.ts), and ProductsList also reads the tab in the browser.
export const revalidate = 86400;

export default function ProductsListPage() {
  return <ShopPage initialTab="pre-order" />;
}
