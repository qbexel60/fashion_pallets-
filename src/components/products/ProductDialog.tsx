'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useBackToClose } from '@/hooks/useBackToClose';
import { useCart } from '../cart/CartContext';
import { useEscapeKey, useFocusTrap, useRestoreFocus, useScrollLock } from './overlay';
import ProductDetails from './ProductDetails';
import type { ShopProduct } from './shop';

type Props = {
  product: ShopProduct;
  onClose: () => void;
  /** Scroll to the options when opened from a card's Add to Cart or Order Now. */
  showOptions?: boolean;
};

export default function ProductDialog({ product, onClose, showOptions = false }: Props) {
  // Order Now opens the order over this dialog: Escape and Tab are the order's until it closes.
  const { isOpen: ordering } = useCart();
  const panelRef = useRef<HTMLDivElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [fullscreen, setFullscreen] = useState(false);

  // The phone's Back button closes this dialog (and the full-screen photo first, see PhotoViewer).
  useBackToClose(true, onClose);
  useScrollLock(true);
  useRestoreFocus();
  useFocusTrap(panelRef, !fullscreen && !ordering, false);
  useEscapeKey(!ordering, () => (fullscreen ? setFullscreen(false) : onClose()));

  useEffect(() => {
    const panel = panelRef.current;
    const options = optionsRef.current;
    if (!showOptions || !panel || !options) return;
    panel.scrollTop += options.getBoundingClientRect().top - panel.getBoundingClientRect().top - 16;
  }, [showOptions]);

  return (
    <div
      className="fixed inset-0 z-[8000] flex items-center justify-center bg-black/70 px-3 sm:px-4"
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative w-full max-w-lg sm:max-w-2xl max-h-[90vh] overflow-y-auto overscroll-contain rounded-2xl bg-gradient-to-br from-gray-900 via-purple-900/90 to-gray-900 border border-white/20 p-4 sm:p-6 outline-none"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 rounded-full bg-white/90 hover:bg-white/75 text-black w-10 h-10 flex items-center justify-center text-sm z-40"
        >
          ✕
        </button>

        <ProductDetails
          product={product}
          titleId={titleId}
          optionsRef={optionsRef}
          fullscreen={fullscreen}
          setFullscreen={setFullscreen}
        />

        <div className="flex justify-end pt-4">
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
  );
}
