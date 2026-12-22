'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useBackToClose } from '@/hooks/useBackToClose';
import { lineMax, useCart, type CartItem } from './CartContext';
import OrderForm, { deliveryArea, useOrderFields } from './OrderForm';
import { useEscapeKey, useFocusTrap, useScrollLock } from '../products/overlay';
import {
  optionsText,
  orderMessage,
  orderTotal,
  sendWhatsAppOrder,
  unitPrice,
  type OrderDetails,
  type OrderLine,
} from '../products/shop';

const orderLineOf = ({ product, options, quantity }: CartItem): OrderLine => ({
  name: product.name,
  type: product.type,
  options,
  quantity,
  price: typeof product.price === 'number' ? unitPrice(product.price, product.offerPrice) : undefined,
});

/** The cart, or the one product being ordered with Order Now, and the form that sends the order to WhatsApp. */
export default function CartDrawer() {
  const { items, direct, isOpen, closeCart, updateQuantity, updateDirect, removeFromCart, clearCart } = useCart();
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const formId = useId();
  const [fields, updateFields] = useOrderFields();
  // WhatsApp was opened with the order; it is not sent until the customer taps Send there.
  const [handedOver, setHandedOver] = useState(false);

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

  const shown = direct ? [direct] : items;
  const lines = shown.map(orderLineOf);

  // The note goes away when the order changes or the drawer closes.
  const orderKey = isOpen ? JSON.stringify(lines) : '';
  useEffect(() => setHandedOver(false), [orderKey]);

  if (!isOpen) return null;

  const hasItems = shown.length > 0;
  const pieces = shown.reduce((sum, item) => sum + item.quantity, 0);
  const productCount = new Set(shown.map((item) => item.product.id)).size;
  const total = orderTotal(lines);
  const area = deliveryArea(fields);

  const handleOrder = (details: OrderDetails) => {
    setHandedOver(true);
    sendWhatsAppOrder(orderMessage(lines, details));
  };

  return (
    // Above the navbar's floating buttons (z-6000) and the product dialog (z-8000), whose Order Now opens it.
    <div className="fixed inset-0 z-[8500] font-sans">
      <div className="absolute inset-0 bg-black/60" onClick={closeCart} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="absolute top-0 right-0 bottom-0 w-full max-w-md bg-[linear-gradient(to_bottom,#030712,#22093a,#111827)] border-l border-white/15 shadow-2xl flex flex-col outline-none"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div>
            <h2 id={titleId} className="text-lg font-semibold text-white">
              {direct ? 'Your order' : 'Cart'}
            </h2>
            <p className="text-xs text-gray-300">
              {hasItems
                ? `${pieces} pcs in ${productCount} product${productCount > 1 ? 's' : ''}`
                : 'No items added yet'}
            </p>
          </div>
          <button
            type="button"
            onClick={closeCart}
            aria-label={direct ? 'Close order' : 'Close cart'}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-sm"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 space-y-3">
          {!hasItems ? (
            <p className="text-sm text-gray-300">Add products from the list to see them here.</p>
          ) : (
            <>
              {shown.map((item) => {
                const chosen = optionsText(item.options);
                const { price } = orderLineOf(item);
                const max = lineMax(shown, item);
                const setQuantity = (quantity: number) =>
                  direct ? updateDirect(quantity) : updateQuantity(item.key, quantity);
                return (
                  <div
                    key={item.key}
                    className="flex items-start justify-between gap-3 rounded-lg border border-white/15 bg-white/5 px-3 py-2"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-white line-clamp-2">{item.product.name}</p>
                      {chosen && <p className="text-xs text-gray-200 mt-0.5">{chosen}</p>}
                      {item.product.type && <p className="text-[11px] text-gray-400 mt-0.5">{item.product.type}</p>}
                      {price !== undefined && (
                        <p className="text-sm text-white mt-1">
                          ৳{Math.round(price) * item.quantity}
                          {item.quantity > 1 && (
                            <span className="text-xs text-gray-300">
                              {' '}
                              (৳{Math.round(price)} x {item.quantity})
                            </span>
                          )}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <div
                        className="flex items-center gap-1"
                        role="group"
                        aria-label={`Pieces of ${item.product.name}`}
                      >
                        <button
                          type="button"
                          aria-label="One less"
                          disabled={item.quantity <= 1}
                          onClick={() => setQuantity(item.quantity - 1)}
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
                          onClick={() => setQuantity(item.quantity + 1)}
                          className="w-10 h-10 sm:w-8 sm:h-8 rounded-full bg-white/10 text-white text-sm flex items-center justify-center touch-manipulation disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>
                      {item.product.stock !== undefined && item.quantity >= max && (
                        <p className="text-[11px] text-gray-400">Only {item.product.stock} in stock</p>
                      )}
                      {!direct && (
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.key)}
                          className="-mr-2 min-h-10 px-2 text-[11px] text-red-300 hover:text-red-200"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              {!direct && (
                <button
                  type="button"
                  onClick={clearCart}
                  className="block ml-auto min-h-10 px-2 text-xs text-gray-300 hover:text-white"
                >
                  Clear Cart
                </button>
              )}
              <OrderForm id={formId} fields={fields} onChange={updateFields} onOrder={handleOrder} />
            </>
          )}
        </div>

        {hasItems && (
          <div className="border-t border-white/10 bg-black/30 px-4 py-3">
            {total !== undefined && (
              <dl lang="bn" className="mb-3 space-y-1 text-sm text-gray-200">
                <div className="flex justify-between">
                  <dt>প্রোডাক্ট</dt>
                  <dd>৳{total}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>ডেলিভারি</dt>
                  <dd>{area ? `৳${area.charge}` : 'জায়গা বেছে নিন'}</dd>
                </div>
                {area && (
                  <div className="flex justify-between text-lg font-bold text-white" aria-live="polite">
                    <dt>মোট</dt>
                    <dd>৳{total + area.charge}</dd>
                  </div>
                )}
              </dl>
            )}
            <button
              type="submit"
              form={formId}
              className="w-full min-h-12 px-4 py-2.5 rounded-lg bg-[#25D366] hover:bg-[#1ebe5b] text-base font-bold text-[#04220f]"
            >
              Place Order on WhatsApp
            </button>
            <p lang="bn" role="status" className="mt-2 text-center text-xs leading-5 text-gray-300">
              {handedOver
                ? 'WhatsApp-এ গিয়ে Send চাপুন, তাহলেই অর্ডার আমাদের কাছে চলে আসবে।'
                : 'WhatsApp খুলবে, সেখানে Send চাপলেই অর্ডার চলে আসবে।'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
