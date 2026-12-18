'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { imageOrPlaceholder } from '@/lib/placeholder';
import { LOGGED_OUT, NO_CONNECTION, errorMessage, readJson } from './adminApi';

type Product = {
  id: string;
  name: string;
  imglink: string;
  type: string;
  sortOrder?: number;
  active?: boolean;
};

export default function SortProducts() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  // A failed save keeps the list on screen with this message, so the order can be saved again.
  const [saveError, setSaveError] = useState('');
  const [loggedOut, setLoggedOut] = useState(false);
  const [success, setSuccess] = useState('');
  const successTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/admin/products');
      const reply = await readJson(res);

      if (res.ok && reply?.success === true && Array.isArray(reply.data)) {
        setProducts(reply.data as Product[]);
      } else if (res.status === 401) {
        setLoadError(LOGGED_OUT);
        router.push('/admin/login');
      } else {
        setLoadError(errorMessage(reply, 'Could not load the products.'));
      }
    } catch {
      setLoadError(NO_CONNECTION);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  useEffect(() => () => clearTimeout(successTimer.current), []);

  const showSuccess = (message: string) => {
    clearTimeout(successTimer.current);
    setSuccess(message);
    successTimer.current = setTimeout(() => setSuccess(''), 3000);
  };

  const moveItem = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= products.length) return;
    setProducts((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, item);
      return copy;
    });
  };

  const moveToTop = (index: number) => {
    moveItem(index, 0);
  };

  const handleSave = async () => {
    if (saving) return;
    setSaveError('');
    setLoggedOut(false);
    // A message from the last save must not stay next to this save's result.
    clearTimeout(successTimer.current);
    setSuccess('');

    // Only the products whose place changed; each gets its position in the list.
    const items = products.flatMap((p, index) =>
      (p.sortOrder ?? 0) === index ? [] : [{ id: p.id, sortOrder: index }],
    );
    if (items.length === 0) {
      showSuccess('No changes to save');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/admin/products/reorder', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ items }),
      });
      const reply = await readJson(res);

      if (res.ok && reply?.success === true) {
        // Record what was saved. The list stays as it is, so moves made during the save are kept for the next one.
        const saved = new Map(items.map((item) => [item.id, item.sortOrder]));
        setProducts((prev) => prev.map((p) => (saved.has(p.id) ? { ...p, sortOrder: saved.get(p.id) } : p)));
        showSuccess('Order saved successfully');
      } else if (res.status === 401) {
        setLoggedOut(true);
        setSaveError(LOGGED_OUT);
      } else {
        setSaveError(errorMessage(reply, 'Could not save the order. Please try again.'));
      }
    } catch {
      setSaveError(NO_CONNECTION);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white/10 backdrop-blur-md rounded-xl p-6 border border-white/20 text-white text-center">
        Loading products for sorting...
      </div>
    );
  }

  if (loadError) {
    return (
      <div role="alert" className="bg-red-500/20 border border-red-500 rounded-xl p-6 text-red-200 text-center">
        <p>{loadError}</p>
        <button
          type="button"
          onClick={() => void fetchProducts()}
          className="mt-4 px-6 py-3 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold rounded-lg transition-colors"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white/10 backdrop-blur-md rounded-xl border border-white/20 p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row justify-between gap-3 sm:gap-4 mb-4">
        <div className="text-sm text-gray-200">
          Total products: <span className="font-semibold text-white">{products.length}</span>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-5 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 text-white text-sm sm:text-base font-semibold disabled:opacity-60 disabled:cursor-not-allowed hover:from-purple-700 hover:to-pink-700 transition-colors"
        >
          {saving ? 'Saving...' : 'Save Order'}
        </button>
      </div>

      {saveError && (
        <div
          role="alert"
          className="mb-4 text-sm text-red-200 bg-red-500/20 border border-red-500 rounded-lg px-3 py-2"
        >
          {loggedOut ? (
            // The login page opens in a new tab, so the arranged order stays here.
            <>
              You are logged out.{' '}
              <Link href="/admin/login" target="_blank" className="font-semibold underline underline-offset-4">
                Log in (opens a new tab)
              </Link>
              , then tap Save Order again.
            </>
          ) : (
            saveError
          )}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="mb-4 text-sm text-green-200 bg-green-500/20 border border-green-500 rounded-lg px-3 py-2"
        >
          {success}
        </div>
      )}

      <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
        {products.map((product, index) => (
          <div
            key={product.id}
            className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-lg px-3 py-2"
          >
            <div className="w-6 text-xs text-gray-300 flex-shrink-0 text-center">{index + 1}</div>
            <div className="relative w-12 h-12 rounded-md overflow-hidden flex-shrink-0">
              <Image
                src={imageOrPlaceholder(product.imglink)}
                alt={product.name}
                fill
                sizes="48px"
                className="object-cover"
              />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-white text-sm font-medium truncate">{product.name}</p>
                {product.active === false && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] bg-red-500/20 text-red-200">Inactive</span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-1 text-[11px] text-gray-300">
                <span
                  className={`px-1.5 py-0.5 rounded ${
                    product.type.toLowerCase().includes('pre-order')
                      ? 'bg-purple-500/20 text-purple-200'
                      : 'bg-green-500/20 text-green-200'
                  }`}
                >
                  {product.type}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-white/10 text-gray-200">
                  Sort: {typeof product.sortOrder === 'number' ? product.sortOrder : 0}
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-1 flex-shrink-0">
              <button
                type="button"
                onClick={() => moveToTop(index)}
                aria-label={`Move ${product.name} to the top`}
                className="px-2 py-1 rounded bg-white/10 text-[10px] text-gray-100 hover:bg-white/20"
              >
                Top
              </button>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => moveItem(index, index - 1)}
                  aria-label={`Move ${product.name} up`}
                  className="px-2 py-1 rounded bg-white/10 text-[10px] text-gray-100 hover:bg-white/20"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => moveItem(index, index + 1)}
                  aria-label={`Move ${product.name} down`}
                  className="px-2 py-1 rounded bg-white/10 text-[10px] text-gray-100 hover:bg-white/20"
                >
                  ↓
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
