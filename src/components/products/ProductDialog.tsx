'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Image from 'next/image';
import { useBackToClose } from '@/hooks/useBackToClose';
import { imageOrPlaceholder } from '@/lib/placeholder';
import { cartCount, useCart } from '../cart/CartContext';
import { useEscapeKey, useFocusTrap, useRestoreFocus, useScrollLock } from './overlay';
import {
  MAX_QTY,
  cartMeta,
  isPreOrder,
  optionGroups,
  orderLine,
  sendWhatsAppOrder,
  stockLimit,
  type ChosenOption,
  type ShopProduct,
} from './shop';

type Props = {
  product: ShopProduct;
  onClose: () => void;
  /** Scroll to the options when opened from a card's Add to Cart or Order Now. */
  showOptions?: boolean;
};

/** "Choose a Size", "Choose an Option" */
function chooseText(name: string) {
  return `Choose ${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`;
}

export default function ProductDialog({ product, onClose, showOptions = false }: Props) {
  const { items, addToCart } = useCart();
  const panelRef = useRef<HTMLDivElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const qtyLabelId = useId();

  const images = [...new Set([product.imglink, ...product.moreImages].filter(Boolean))];
  const [imageIndex, setImageIndex] = useState(0);
  const mainImage = imageOrPlaceholder(images[imageIndex] ?? images[0]);
  const [fullscreen, setFullscreen] = useState(false);

  const groups = optionGroups(product);
  // A group with a single choice is picked already.
  const [picked, setPicked] = useState<Record<string, string>>(() =>
    Object.fromEntries(groups.filter(([, values]) => values.length === 1).map(([name, values]) => [name, values[0]])),
  );
  const [showMissing, setShowMissing] = useState(false);

  const limit = stockLimit(product); // undefined: a pre-order, no limit
  const soldOut = limit === 0;
  const maxQty = limit ?? MAX_QTY;
  // What the customer typed; turned into a number between 1 and maxQty when it is used.
  const [qtyText, setQtyText] = useState('1');
  const qty = Math.min(Math.max(1, parseInt(qtyText, 10) || 1), Math.max(1, maxQty));
  const allInCart = limit !== undefined && !soldOut && cartCount(items, product.id) >= limit;

  // Counts Add to Cart taps; the button reads "Added ✓" for 2 seconds after each one.
  const [addedTap, setAddedTap] = useState(0);
  useEffect(() => {
    if (!addedTap) return;
    const timer = window.setTimeout(() => setAddedTap(0), 2000);
    return () => window.clearTimeout(timer);
  }, [addedTap]);

  // The phone's Back button closes this dialog (and the full-screen photo first, see PhotoViewer).
  useBackToClose(true, onClose);
  useScrollLock(true);
  useRestoreFocus();
  useFocusTrap(panelRef, !fullscreen, false);
  useEscapeKey(true, () => (fullscreen ? setFullscreen(false) : onClose()));

  useEffect(() => {
    const panel = panelRef.current;
    const options = optionsRef.current;
    if (!showOptions || !panel || !options) return;
    panel.scrollTop += options.getBoundingClientRect().top - panel.getBoundingClientRect().top - 16;
  }, [showOptions]);

  /** The chosen options, or null (and a message at each group still to choose) when one is missing. */
  const chosenOptions = (): ChosenOption[] | null => {
    if (groups.some(([name]) => !picked[name])) {
      setShowMissing(true);
      return null;
    }
    return groups.map(([name]) => ({ name, value: picked[name] }));
  };

  const handleAddToCart = () => {
    if (soldOut || allInCart) return;
    const options = chosenOptions();
    if (!options) return;
    setQtyText(String(qty));
    addToCart(cartMeta(product), qty, options);
    setAddedTap((tap) => tap + 1);
  };

  const handleOrderNow = () => {
    if (soldOut) return;
    const options = chosenOptions();
    if (!options) return;
    setQtyText(String(qty));
    sendWhatsAppOrder([orderLine(qty, product.name, options)]);
  };

  // touch-manipulation: quick repeated taps must not zoom the page on iPhones.
  const stepButton =
    'w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white text-base flex items-center justify-center touch-manipulation disabled:opacity-40 disabled:hover:bg-white/10';

  return (
    <>
      <div
        className="fixed inset-0 z-[8000] flex items-center justify-center bg-black/70 px-3 sm:px-4"
        onClick={onClose}
      >
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className="relative w-full max-w-lg sm:max-w-2xl max-h-[90vh] overflow-y-auto overscroll-contain rounded-2xl bg-gradient-to-br from-gray-900 via-purple-900/90 to-gray-900 border border-white/20 p-4 sm:p-6 outline-none"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3 right-3 rounded-full bg-white/90 hover:bg-white/75 text-black w-10 h-10 flex items-center justify-center text-sm z-40"
          >
            ✕
          </button>

          {/* Images */}
          <div>
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              disabled={images.length === 0}
              aria-label="Show photo full screen"
              className="relative w-full h-56 sm:h-72 md:h-80 rounded-xl overflow-hidden mb-3 sm:mb-4 focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              {/* sizes: the dialog's width (max-w-lg, sm:max-w-2xl) minus the page margin, padding and border */}
              <Image
                src={mainImage}
                alt={product.name}
                fill
                sizes="(min-width: 704px) 622px, (min-width: 640px) calc(100vw - 82px), (min-width: 536px) 478px, calc(100vw - 58px)"
                className="object-cover"
              />
            </button>

            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1 mb-3 sm:mb-4">
                {images.map((img, index) => (
                  <button
                    key={img + index.toString()}
                    type="button"
                    onClick={() => setImageIndex(index)}
                    aria-label={`Photo ${index + 1}`}
                    aria-pressed={index === imageIndex}
                    className={`relative flex-shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded-lg overflow-hidden border ${
                      index === imageIndex ? 'border-purple-400' : 'border-white/20 hover:border-white/40'
                    }`}
                  >
                    <Image
                      src={imageOrPlaceholder(img)}
                      alt={`${product.name} ${index + 1}`}
                      fill
                      sizes="(min-width: 640px) 78px, 62px"
                      className="object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Content */}
          <div className="space-y-3 sm:space-y-4">
            <div>
              <h3 id={titleId} className="text-lg sm:text-2xl font-bold text-white mb-1">
                {product.name}
              </h3>
              <p className="text-xs sm:text-sm text-gray-300 whitespace-pre-line">{product.description}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {product.offerPrice && product.offerPrice < product.price ? (
                <>
                  <span className="text-lg sm:text-2xl font-bold text-white">৳{Math.round(product.offerPrice)}</span>
                  <span className="text-xs sm:text-sm text-gray-400 line-through">৳{Math.round(product.price)}</span>
                </>
              ) : (
                <span className="text-lg sm:text-2xl font-bold text-white">৳{Math.round(product.price)}</span>
              )}
              <span
                className={`inline-block px-2 py-1 rounded text-[10px] sm:text-xs font-semibold ${
                  isPreOrder(product.type) ? 'bg-purple-500/20 text-purple-300' : 'bg-green-500/20 text-green-300'
                }`}
              >
                {product.type}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs sm:text-sm text-gray-300 bg-white/5 rounded-lg px-3 py-2">
              {soldOut ? (
                <span className="font-semibold text-red-300">Sold out</span>
              ) : (
                <span>
                  Qty: <span className="font-semibold text-white">{product.quantity}</span>
                </span>
              )}
              <span className="truncate max-w-[60%] text-right">
                Delivery: <span className="font-semibold text-white">{product.deliveryTime}</span>
              </span>
            </div>

            {/* Options: one choice per group before ordering */}
            {groups.length > 0 && (
              <div ref={optionsRef} className="space-y-3 text-xs sm:text-sm text-gray-200">
                {groups.map(([name, values], groupIndex) => {
                  const missing = showMissing && !picked[name];
                  const labelId = `${titleId}-option-${groupIndex}`;
                  return (
                    <div key={name} role="group" aria-labelledby={labelId}>
                      <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2">
                        <span id={labelId} className="font-medium text-gray-200 sm:min-w-[80px]">
                          {name}:
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {values.map((value) => {
                            const selected = picked[name] === value;
                            return (
                              <button
                                key={value}
                                type="button"
                                aria-pressed={selected}
                                onClick={() =>
                                  setPicked((prev) => {
                                    const next = { ...prev };
                                    if (selected) delete next[name];
                                    else next[name] = value;
                                    return next;
                                  })
                                }
                                className={`min-h-10 px-3.5 rounded-full border text-xs sm:text-sm transition-colors ${
                                  selected
                                    ? 'bg-white text-gray-900 border-white font-semibold'
                                    : missing
                                      ? 'bg-white/10 border-pink-300/70 text-gray-100 hover:bg-white/20'
                                      : 'bg-white/10 border-white/20 text-gray-100 hover:bg-white/20'
                                }`}
                              >
                                {value}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      {missing && (
                        <p role="alert" className="mt-1.5 font-semibold text-pink-300 sm:pl-[88px]">
                          {chooseText(name)}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Quantity + Actions */}
            {soldOut ? (
              <button
                type="button"
                disabled
                className="w-full min-h-11 px-4 py-2 rounded-lg bg-white/10 text-sm font-semibold text-gray-400 cursor-not-allowed"
              >
                Sold out
              </button>
            ) : (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
                <div className="flex items-center gap-2">
                  <span id={qtyLabelId} className="text-xs sm:text-sm text-gray-300">
                    Order Qty:
                  </span>
                  <button
                    type="button"
                    aria-label="One less"
                    disabled={qty <= 1}
                    onClick={() => setQtyText(String(qty - 1))}
                    className={stepButton}
                  >
                    -
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    enterKeyHint="done"
                    aria-labelledby={qtyLabelId}
                    value={qtyText}
                    onChange={(e) => setQtyText(e.target.value.replace(/\D/g, '').slice(0, 3))}
                    onBlur={() => setQtyText(String(qty))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur();
                    }}
                    className="w-14 h-10 sm:h-9 px-2 rounded-md bg-white/10 border border-white/20 text-center text-base sm:text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                  <button
                    type="button"
                    aria-label="One more"
                    disabled={qty >= maxQty}
                    onClick={() => setQtyText(String(Math.min(qty + 1, maxQty)))}
                    className={stepButton}
                  >
                    +
                  </button>
                </div>
                <div className="flex flex-1 gap-2">
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={allInCart && !addedTap}
                    className="flex-1 min-h-11 px-3 sm:px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-xs sm:text-sm font-semibold text-white text-center disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {addedTap ? 'Added ✓' : allInCart ? 'All in cart' : 'Add to Cart'}
                  </button>
                  <button
                    type="button"
                    onClick={handleOrderNow}
                    className="flex-1 min-h-11 px-3 sm:px-4 py-2 rounded-lg bg-[#25D366] hover:bg-[#1ebe5b] text-xs sm:text-sm font-semibold text-white text-center"
                  >
                    Order Now
                  </button>
                </div>
                <span className="sr-only" aria-live="polite">
                  {addedTap ? 'Added to cart' : ''}
                </span>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 sm:px-6 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-sm sm:text-base text-white border border-white/20"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>

      {fullscreen && <PhotoViewer src={mainImage} alt={product.name} onClose={() => setFullscreen(false)} />}
    </>
  );
}

/** The product photo over the whole screen. Back, Escape, ✕ or a tap outside the photo close it. */
function PhotoViewer({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  // Mounted only while open, so it owns a history entry of its own: Back closes the photo first.
  useBackToClose(true, onClose);
  useFocusTrap(ref, true);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      tabIndex={-1}
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/90 outline-none"
      onClick={onClose}
    >
      <div className="relative w-full h-full max-w-5xl max-h-[90vh] px-4" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close photo"
          className="absolute top-4 left-4 z-10 rounded-full bg-white/90 hover:bg-white/75 text-black w-12 h-12 flex items-center justify-center text-lg font-semibold shadow-lg border border-white/30"
        >
          ✕
        </button>
        <div className="relative w-full h-full">
          <Image
            src={src}
            alt={alt}
            fill
            sizes="(min-width: 1024px) 992px, calc(100vw - 32px)"
            className="object-contain"
          />
        </div>
      </div>
    </div>
  );
}
