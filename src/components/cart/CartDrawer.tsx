'use client';

import { useEffect, useId, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useBackToClose } from '@/hooks/useBackToClose';
import { lineMax, useCart } from './CartContext';
import { useEscapeKey, useFocusTrap, useScrollLock } from '../products/overlay';
import { optionsText, orderLine, sendWhatsAppOrder, unitPrice } from '../products/shop';

export default function CartDrawer() {
  const { items, totalItems, isOpen, closeCart, updateQuantity, removeFromCart, clearCart } = useCart();
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  // The phone's Back button closes the cart instead of leaving the page.
  useBackToClose(isOpen, closeCart);
  useEscapeKey(isOpen, closeCart);
  useScrollLock(isOpen);
  useFocusTrap(panelRef, isOpen);

  // Close the cart when the page changes.
  const pathname = usePathname();
  const shownPath = useRef(pathname);
  useEffect(() => {
    if (shownPath.current === pathname) return;
    shownPath.current = pathname;
    closeCart();
  }, [pathname, closeCart]);

  const handlePlaceOrder = () => {
    if (items.length === 0) return;
    sendWhatsAppOrder(items.map((item) => orderLine(item.quantity, item.product.name, item.options)));
  };

  if (!isOpen) return null;

  const hasItems = items.length > 0;
  const productCount = new Set(items.map((item) => item.product.id)).size;

  return (
    // Above the navbar's floating buttons (z-6000), below the product dialog (z-8000) and its photo (z-10000).
    <div className="fixed inset-0 z-[6500]">
      <div className="absolute inset-0 bg-black/60" onClick={closeCart} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="absolute top-0 right-0 bottom-0 w-full max-w-md bg-gradient-to-b from-gray-950 via-purple-950/80 to-gray-900 border-l border-white/15 shadow-2xl flex flex-col outline-none"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div>
            <h2 id={titleId} className="text-lg font-semibold text-white">
              Cart
            </h2>
            <p className="text-xs text-gray-300">
              {hasItems
                ? `${totalItems} pcs in ${productCount} product${productCount > 1 ? 's' : ''}`
                : 'No items added yet'}
            </p>
          </div>
          <button
            type="button"
            onClick={closeCart}
            aria-label="Close cart"
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-sm"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 space-y-3">
          {!hasItems ? (
            <p className="text-sm text-gray-300">Add products from the list to see them here.</p>
          ) : (
            items.map((item) => {
              const chosen = optionsText(item.options);
              const price =
                typeof item.product.price === 'number'
                  ? unitPrice(item.product.price, item.product.offerPrice)
                  : undefined;
              const max = lineMax(items, item);
              return (
                <div
                  key={item.key}
                  className="flex items-start justify-between gap-3 rounded-lg border border-white/15 bg-white/5 px-3 py-2"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{item.product.name}</p>
                    {chosen && <p className="text-xs text-gray-200 mt-0.5">{chosen}</p>}
                    {item.product.type && <p className="text-[11px] text-gray-400 mt-0.5">{item.product.type}</p>}
                    {price !== undefined && <p className="text-xs text-gray-300 mt-1">৳{Math.round(price)}</p>}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <div className="flex items-center gap-1" role="group" aria-label={`Pieces of ${item.product.name}`}>
                      <button
                        type="button"
                        aria-label="One less"
                        disabled={item.quantity <= 1}
                        onClick={() => updateQuantity(item.key, item.quantity - 1)}
                        className="w-10 h-10 sm:w-8 sm:h-8 rounded-full bg-white/10 text-white text-sm flex items-center justify-center touch-manipulation disabled:opacity-40"
                      >
                        -
                      </button>
                      <span className="min-w-8 text-center text-sm text-white" aria-live="polite">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="One more"
                        disabled={item.quantity >= max}
                        onClick={() => updateQuantity(item.key, item.quantity + 1)}
                        className="w-10 h-10 sm:w-8 sm:h-8 rounded-full bg-white/10 text-white text-sm flex items-center justify-center touch-manipulation disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>
                    {item.product.stock !== undefined && item.quantity >= max && (
                      <p className="text-[11px] text-gray-400">Only {item.product.stock} in stock</p>
                    )}
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.key)}
                      className="-mr-2 min-h-10 px-2 text-[11px] text-red-300 hover:text-red-200"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="border-t border-white/10 px-4 py-3 space-y-2">
          <button
            type="button"
            disabled={!hasItems}
            onClick={handlePlaceOrder}
            className="w-full px-4 py-2.5 rounded-lg bg-[#25D366] hover:bg-[#1ebe5b] text-sm font-semibold text-white disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Place Order on WhatsApp
          </button>
          {hasItems && (
            <button
              type="button"
              onClick={clearCart}
              className="w-full min-h-10 px-4 py-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-gray-200"
            >
              Clear Cart
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
