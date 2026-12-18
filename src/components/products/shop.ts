import { WHATSAPP_NUMBER } from '@/constants/socialLinks';

/** A shop product as the products page sends it to the browser (see getProducts in lib/products.ts). */
export type ShopProduct = {
  id: string;
  name: string;
  description: string;
  /** Main photo; '' when the product has no photo the site can show. */
  imglink: string;
  moreImages: string[];
  price: number;
  offerPrice: number | null;
  /** Pieces in stock. Only stock products are limited by it; pre-orders are not. */
  quantity: number;
  /** 'pre-order' or 'stock'; anything that isn't a pre-order counts as stock. */
  type: string;
  deliveryTime: string;
  /** Option groups the customer picks from, e.g. { Size: ['38/39', '40/41'], Color: ['Black'] }. */
  variants: Record<string, string[]>;
};

/** One chosen option, e.g. { name: 'Size', value: '38/39' }. */
export type ChosenOption = { name: string; value: string };

/** Most pieces one order line can have. Stock products are also limited by their stock. */
export const MAX_QTY = 999;

/** The rule that splits the shop's tabs: 'pre-order' (or 'preorder') in the type means pre-order. */
export function isPreOrder(type: string | null | undefined): boolean {
  return /pre-?order/i.test(type ?? '');
}

/** Pieces a customer can order: a stock product's quantity, or undefined (no limit) for a pre-order. */
export function stockLimit(product: { type: string; quantity: number }): number | undefined {
  if (isPreOrder(product.type)) return undefined;
  return Number.isFinite(product.quantity) ? Math.max(0, Math.floor(product.quantity)) : 0;
}

/** A stock product with nothing left. Pre-orders are never sold out. */
export function isSoldOut(product: { type: string; quantity: number }): boolean {
  return stockLimit(product) === 0;
}

/** The price the customer pays: the offer price when it is set and lower than the price. */
export function unitPrice(price: number, offerPrice?: number | null): number {
  return offerPrice && offerPrice < price ? offerPrice : price;
}

/** The product's option groups that have choices, in the order the admin entered them. */
export function optionGroups(product: { variants?: Record<string, string[]> | null }): [string, string[]][] {
  const variants = product.variants;
  if (!variants || typeof variants !== 'object') return [];
  return Object.entries(variants).filter(
    ([name, values]) => name.trim() !== '' && Array.isArray(values) && values.length > 0,
  );
}

/** "Size: 38/39, Color: Black" */
export function optionsText(options: ChosenOption[]): string {
  return options.map((option) => `${option.name}: ${option.value}`).join(', ');
}

/** One line of a WhatsApp order, e.g. "1 pcs French Ballet Shoes (Size: 38/39, Color: Black)". */
export function orderLine(quantity: number, name: string, options: ChosenOption[] = []): string {
  const chosen = optionsText(options);
  return `${quantity} pcs ${name}${chosen ? ` (${chosen})` : ''}`;
}

/** What the cart keeps about a product (see CartProductMeta). */
export function cartMeta(product: ShopProduct) {
  return {
    id: product.id,
    name: product.name,
    price: product.price,
    offerPrice: product.offerPrice,
    image: product.imglink || undefined,
    type: product.type,
    stock: stockLimit(product),
  };
}

/** Opens WhatsApp with the order text filled in. */
export function sendWhatsAppOrder(lines: string[]) {
  const text = `Hi, I want to order\n${lines.join(',\n')}`;
  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
  // Some in-app browsers (Facebook, Instagram) block new windows: open WhatsApp in this tab then.
  const opened = window.open(url, '_blank');
  if (opened) opened.opener = null;
  else window.location.href = url;
}
