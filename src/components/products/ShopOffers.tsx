import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { isPreOrder, isSoldOut, productPath, unitPrice, type ShopProduct } from './shop';

/** Where to buy a gallery product now: one row for ready stock and one for pre-order. Nothing when it isn't sold. */
export default function ShopOffers({ products }: { products: ShopProduct[] }) {
  const offers = products
    .filter((product) => !isSoldOut(product))
    .sort((a, b) => Number(isPreOrder(a.type)) - Number(isPreOrder(b.type)));
  if (offers.length === 0) return null;
  return (
    <div className="mt-6 grid max-w-xl gap-3 font-sans">
      {offers.map((product) => {
        const preOrder = isPreOrder(product.type);
        return (
          <Link
            key={product.id}
            href={productPath(product)}
            className={`flex items-center justify-between gap-4 rounded-2xl bg-gradient-to-r px-4 py-3 text-white ${
              preOrder ? 'from-[#4a1160] to-[#7d2ba0]' : 'from-[#084a2d] to-[#0f7a4c]'
            }`}
          >
            <span className="min-w-0">
              <span className="block font-bold">
                {preOrder ? 'Open for pre-order' : 'In stock now'} · ৳
                {Math.round(unitPrice(product.price, product.offerPrice))}
              </span>
              <span className="mt-0.5 block text-sm leading-5 text-white/85">{product.deliveryTime}</span>
            </span>
            <span
              className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-5 text-sm font-bold ${
                preOrder ? 'bg-[#d06bff] text-[#17021f]' : 'bg-[#19e08a] text-[#04140c]'
              }`}
            >
              Buy
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        );
      })}
    </div>
  );
}
