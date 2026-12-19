'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { imageOrPlaceholder } from '@/lib/placeholder';
import { cartCount, useCart } from '../cart/CartContext';
import ProductDialog from './ProductDialog';
import { cartMeta, optionGroups, orderLine, sendWhatsAppOrder, stockLimit, type ShopProduct } from './shop';

type Tab = 'pre-order' | 'stock';

type Props = {
  preOrderProducts: ShopProduct[];
  stockProducts: ShopProduct[];
  /** The tab in the page's HTML: Stock on the page served for ?tab=stock, else Pre-Order. */
  initialTab?: Tab;
};

/**
 * The tab asked for in the address (?tab=stock; any other tab means Pre-Order), or `fallback` when it names none.
 * Read the way Vercel matches the rewrite in next.config.ts, so it agrees with the page the server sent and the tab
 * never switches after the page shows: in any case (?tab=Stock gets the Stock page too), and the last ?tab= if
 * there are several.
 */
function tabInAddress(fallback: Tab): Tab {
  const tabs = new URLSearchParams(window.location.search).getAll('tab');
  if (tabs.length === 0) return fallback;
  return tabs[tabs.length - 1].toLowerCase() === 'stock' ? 'stock' : 'pre-order';
}

export default function ProductsList({ preOrderProducts, stockProducts, initialTab = 'pre-order' }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>(initialTab);
  const [open, setOpen] = useState<{ product: ShopProduct; showOptions: boolean } | null>(null);
  // The card whose Add to Cart was just tapped; its button reads "Added ✓" for 2 seconds.
  const [justAdded, setJustAdded] = useState<{ id: string; tap: number } | null>(null);
  const { items, addToCart, syncProducts } = useCart();

  // The page is static: /products/list has the Pre-Order tab in its HTML, and ?tab=stock is served by a
  // copy with the Stock tab (initialTab). The tab in the address is also read here, in the browser, in
  // case a page arrives for an address with another tab. A layout effect runs before paint, so after a
  // client-side navigation (e.g. the home page's Stock button) the right tab shows straight away. It is
  // read again on Back/Forward and when the page gets new data, but only a change of the address's tab
  // overrides a tab the customer picked.
  const addressTab = useRef<Tab | null>(null);
  useLayoutEffect(() => {
    const path = window.location.pathname;
    const sync = () => {
      if (window.location.pathname !== path) return; // Back is leaving this page
      const tab = tabInAddress(initialTab);
      if (tab === addressTab.current) return;
      addressTab.current = tab;
      setActiveTab(tab);
    };
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, [preOrderProducts, stockProducts, initialTab]);

  // Bring a saved cart up to date: current names, prices and stock; hidden or sold-out products leave it.
  useEffect(() => {
    syncProducts([...preOrderProducts, ...stockProducts].map(cartMeta));
  }, [preOrderProducts, stockProducts, syncProducts]);

  useEffect(() => {
    if (!justAdded) return;
    const timer = window.setTimeout(() => setJustAdded(null), 2000);
    return () => window.clearTimeout(timer);
  }, [justAdded]);

  const products = activeTab === 'stock' ? stockProducts : preOrderProducts;
  const otherTab: Tab = activeTab === 'stock' ? 'pre-order' : 'stock';
  const otherProducts = activeTab === 'stock' ? preOrderProducts : stockProducts;

  // A product with options (size, colour) opens its dialog, where the customer picks them.
  const handleCardAdd = (product: ShopProduct) => {
    if (optionGroups(product).length > 0) {
      setOpen({ product, showOptions: true });
      return;
    }
    const limit = stockLimit(product);
    if (limit !== undefined && cartCount(items, product.id) >= limit) return; // all of its stock is in the cart
    addToCart(cartMeta(product), 1);
    setJustAdded((prev) => ({ id: product.id, tap: (prev?.tap ?? 0) + 1 }));
  };

  const handleCardOrder = (product: ShopProduct) => {
    if (optionGroups(product).length > 0) {
      setOpen({ product, showOptions: true });
      return;
    }
    sendWhatsAppOrder([orderLine(1, product.name)]);
  };

  const tabClass = (tab: Tab, border: string) =>
    `px-3 sm:px-6 py-2.5 sm:py-3 font-semibold transition-all text-sm sm:text-base ${
      activeTab === tab ? `text-white border-b-2 ${border}` : 'text-gray-400 hover:text-white'
    }`;

  return (
    <div>
      <p className="text-gray-300 mb-3 sm:mb-4 text-xs sm:text-sm">
        {activeTab === 'stock'
          ? 'Browse our in-stock items. These products are available now and ready to ship.'
          : 'Browse our pre-order collection. These items are coming soon and can be reserved now.'}
      </p>

      <div className="flex gap-2 sm:gap-4 border-b border-white/10 mb-4 sm:mb-6">
        <button
          type="button"
          aria-pressed={activeTab === 'pre-order'}
          onClick={() => setActiveTab('pre-order')}
          className={tabClass('pre-order', 'border-[#C94CF7]')}
        >
          Pre-Order
        </button>
        <button
          type="button"
          aria-pressed={activeTab === 'stock'}
          onClick={() => setActiveTab('stock')}
          className={tabClass('stock', 'border-[#00ff85]')}
        >
          Stock
        </button>
      </div>

      {products.length === 0 ? (
        <div className="rounded-xl sm:rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-6 mt-4 sm:mt-6">
          <h3 className="text-lg sm:text-xl font-bold text-white mb-2">
            {activeTab === 'stock' ? 'Stock' : 'Pre-Order'} Products
          </h3>
          <p className="text-gray-300 text-sm sm:text-base">
            No {activeTab === 'stock' ? 'stock' : 'pre-order'} products available at the moment. Check back soon!
          </p>
          <div className="mt-4 sm:mt-6">
            {otherProducts.length > 0 ? (
              <button
                type="button"
                onClick={() => setActiveTab(otherTab)}
                className="py-2.5 text-white underline underline-offset-4 text-sm sm:text-base"
              >
                See {otherTab === 'stock' ? 'stock' : 'pre-order'} products
              </button>
            ) : (
              <Link
                href="/gallery/preOrdered"
                className="inline-block py-2.5 text-white underline underline-offset-4 text-sm sm:text-base"
              >
                See our gallery
              </Link>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="mb-4 sm:mb-6 mt-4 sm:mt-6">
            <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-white mb-2">
              {activeTab === 'stock' ? 'Stock' : 'Pre-Order'} Products ({products.length})
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
            {products.map((product, index) => {
              const limit = stockLimit(product); // undefined: a pre-order, no limit
              const soldOut = limit === 0;
              const hasOptions = optionGroups(product).length > 0;
              const allInCart = limit !== undefined && !soldOut && cartCount(items, product.id) >= limit;
              const added = justAdded?.id === product.id;
              return (
                <div
                  key={product.id}
                  className="group rounded-xl sm:rounded-2xl border border-white/10 bg-white/5 p-2 sm:p-3 md:p-4 hover:bg-white/10 transition-all hover:scale-105 active:scale-95"
                >
                  <button
                    type="button"
                    onClick={() => setOpen({ product, showOptions: false })}
                    className="block w-full text-left"
                  >
                    <div className="relative w-full h-32 sm:h-40 md:h-48 mb-2 sm:mb-3 md:mb-4 rounded-lg overflow-hidden">
                      {/* sizes: the photo's width in the grid (container, columns, gaps and card padding). The first
                          four photos (the first screen) load at once, the top two on phones before the rest. */}
                      <Image
                        src={imageOrPlaceholder(product.imglink)}
                        alt={product.name}
                        fill
                        sizes="(min-width: 1536px) 324px, (min-width: 1280px) 260px, (min-width: 768px) 196px, (min-width: 640px) 270px, calc(50vw - 40px)"
                        priority={index < 4}
                        fetchPriority={index < 2 ? 'high' : undefined}
                        className="object-cover group-hover:scale-110 transition-transform duration-300"
                      />
                    </div>
                    <h3 className="font-bold text-white mb-1 sm:mb-2 line-clamp-2 text-xs sm:text-sm md:text-base h-8 sm:h-10 overflow-hidden">
                      {product.name}
                    </h3>
                    <p className="text-gray-300 text-xs sm:text-sm mb-1 sm:mb-2 hidden sm:block h-10 sm:h-12 overflow-hidden">
                      {product.description}
                    </p>
                    <div className="flex items-center gap-1 sm:gap-2 mb-1 sm:mb-2 flex-wrap">
                      {product.offerPrice && product.offerPrice < product.price ? (
                        <>
                          <span className="text-sm sm:text-base md:text-lg font-bold text-white">
                            ৳{Math.round(product.offerPrice)}
                          </span>
                          <span className="text-xs sm:text-sm text-gray-400 line-through">
                            ৳{Math.round(product.price)}
                          </span>
                        </>
                      ) : (
                        <span className="text-sm sm:text-base md:text-lg font-bold text-white">
                          ৳{Math.round(product.price)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-[10px] sm:text-xs text-gray-400">
                      {soldOut ? (
                        <span className="font-semibold text-red-300">Sold out</span>
                      ) : (
                        <span>Qty: {product.quantity}</span>
                      )}
                      <span className="truncate ml-1">{product.deliveryTime}</span>
                    </div>
                  </button>

                  {/* Card actions */}
                  <div className="mt-2 flex gap-1 sm:gap-2">
                    {soldOut ? (
                      <button
                        type="button"
                        disabled
                        className="flex-1 min-h-10 sm:min-h-9 px-2 sm:px-3 py-1.5 rounded-lg bg-white/10 text-[10px] sm:text-xs font-semibold text-gray-400 text-center cursor-not-allowed"
                      >
                        Sold out
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleCardAdd(product)}
                          disabled={allInCart && !hasOptions && !added}
                          className="flex-1 min-h-10 sm:min-h-9 px-2 sm:px-3 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-[10px] sm:text-xs font-semibold text-white text-center disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {added ? 'Added ✓' : allInCart && !hasOptions ? 'All in cart' : 'Add to Cart'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCardOrder(product)}
                          className="flex-1 min-h-10 sm:min-h-9 px-2 sm:px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1ebe5b] text-[10px] sm:text-xs font-semibold text-white text-center"
                        >
                          Order Now
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="sr-only" aria-live="polite">
            {justAdded ? 'Added to cart' : ''}
          </p>
        </>
      )}

      {/* Product details dialog; the cart itself is the global CartDrawer */}
      {open && (
        <ProductDialog
          key={open.product.id}
          product={open.product}
          showOptions={open.showOptions}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
