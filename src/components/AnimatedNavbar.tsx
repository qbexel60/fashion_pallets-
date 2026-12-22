'use client';

import { useCallback, useRef, useState } from 'react';
import { Menu, X, Home, Image, Info, Phone, ShoppingCart } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useBackToClose } from '@/hooks/useBackToClose';
import { useCart } from './cart/CartContext';
import { useEscapeKey, useFocusTrap, useScrollLock } from './products/overlay';

const navItems = [
  { icon: Home, label: 'Home', href: '/' },
  { icon: Image, label: 'Gallery', href: '/gallery/preOrdered' },
  // prefetch: Next.js keeps this page's own prefetch. Without it, right after a full load of
  // /products/list?tab=stock the menu's prefetch is matched to that page's data, and a tap waits for the network.
  { icon: ShoppingCart, label: 'Products', href: '/products/list', prefetch: true },
  { icon: Info, label: 'How our Pre-Order Works', href: '/#howitworks' },
  { icon: Phone, label: 'Wanna Pre-Order?', href: '/#contact-form' },
];

const MENU_ID = 'site-menu';

export default function AnimatedNavbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { totalItems, toggleCart, openCart } = useCart();
  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);

  // Close the menu when the page changes.
  const [shownPath, setShownPath] = useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    setMenuOpen(false);
  }

  const closeMenu = useCallback(() => {
    // The closed menu can't hold focus: give it back to the menu button.
    if (navRef.current?.contains(document.activeElement)) toggleRef.current?.focus({ preventScroll: true });
    setMenuOpen(false);
  }, []);

  // The phone's Back button closes the open menu instead of leaving the page.
  useBackToClose(menuOpen, closeMenu);
  useEscapeKey(menuOpen, closeMenu);
  useScrollLock(menuOpen);
  // Tab stays on the menu and its buttons while the menu covers the page.
  useFocusTrap(rootRef, menuOpen, false);

  /**
   * Closes the menu, then runs `action` once the menu's Back entry is gone. Running it at once
   * would clash with that Back step: a page change would be cancelled, a scroll undone, and a
   * cart opened at the same time would leave an extra Back step behind.
   */
  const closeMenuThen = (action: () => void) => {
    if (!menuOpen) {
      action();
      return;
    }
    let done = false;
    const run = () => {
      if (done) return;
      done = true;
      window.removeEventListener('popstate', onPopState);
      window.clearTimeout(fallback);
      action();
    };
    const onPopState = () => window.setTimeout(run, 0);
    window.addEventListener('popstate', onPopState);
    const fallback = window.setTimeout(run, 1000);
    closeMenu();
  };

  const handleLinkClick = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    // New tab or window (Ctrl/Cmd/Shift-click): leave it to the browser.
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    closeMenuThen(() => {
      const target = new URL(href, window.location.href);
      if (target.pathname === window.location.pathname && target.search === window.location.search) {
        // Already on that page: scroll to the section (or the top) instead of loading it again. The address still
        // follows the link (/ for Home, /#contact-form...), so it never keeps an earlier section's #; no new history
        // entry. A null state: Next's router keeps its own state in the entry and takes the new address.
        if (target.hash !== window.location.hash) {
          try {
            window.history.replaceState(null, '', target.href);
          } catch {
            // Safari refuses too many history changes in a short time: the page still scrolls
          }
        }
        const section = target.hash ? document.getElementById(decodeURIComponent(target.hash.slice(1))) : null;
        if (section) section.scrollIntoView({ behavior: 'smooth' });
        else window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        router.push(href);
      }
    });
  };

  const handleCartClick = () => {
    // The menu and the cart are never open together.
    if (menuOpen) closeMenuThen(openCart);
    else toggleCart();
  };

  return (
    <div ref={rootRef} className="relative">
      {/* Cart + Menu Buttons */}
      <div className="fixed top-4 right-4 z-[6000] flex items-center gap-3">
        <button
          type="button"
          onClick={handleCartClick}
          className="relative flex items-center justify-center w-10 h-10 rounded-full bg-black/70 hover:bg-black/85 text-white shadow-lg border border-white/30"
          aria-label={totalItems > 0 ? `Open cart, ${totalItems} ${totalItems === 1 ? 'item' : 'items'}` : 'Open cart'}
          aria-haspopup="dialog"
        >
          <ShoppingCart size={18} aria-hidden="true" />
          {totalItems > 0 && (
            <span
              aria-hidden="true"
              className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-green-500 text-[10px] font-semibold flex items-center justify-center text-white px-1"
            >
              {totalItems}
            </span>
          )}
        </button>

        <button
          ref={toggleRef}
          type="button"
          onClick={() => (menuOpen ? closeMenu() : setMenuOpen(true))}
          className="p-2 bg-gradient-to-l from-[#8d5794] to-[#881cb3] text-primary-foreground rounded-full shadow-lg"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          aria-controls={MENU_ID}
        >
          {menuOpen ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
        </button>
      </div>

      {/* Overlay */}
      {menuOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-[5000] transition-opacity duration-300"
          onClick={closeMenu}
          aria-hidden="true"
        />
      )}

      {/* Navbar - Changed positioning and transform */}
      <nav
        ref={navRef}
        id={MENU_ID}
        aria-label="Menu"
        // While closed, the menu is out of the Tab order and hidden from screen readers.
        inert={!menuOpen}
        className={`fixed top-0 right-0 bottom-0 w-64 text-white bg-gradient-to-b from-[#B947C7] to-[#8632A7] z-[5000] p-4 shadow-lg transform transition-transform duration-300 overflow-y-auto overflow-x-hidden overscroll-contain ${
          menuOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <ul className="mt-16">
          {navItems.map((item, index) => (
            <li
              key={item.label}
              className="transform transition-transform duration-300"
              style={{
                opacity: menuOpen ? 1 : 0,
                transform: `translateX(${menuOpen ? 0 : 20}px)`,
                transition: `all 0.3s ease-in-out ${index * 0.1}s`,
              }}
            >
              <Link
                href={item.href}
                prefetch={item.prefetch}
                onClick={(e) => handleLinkClick(e, item.href)}
                className="flex items-center space-x-4 py-2 text-white hover:text-white/80 transition-colors"
              >
                <item.icon size={24} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
