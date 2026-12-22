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

/** The part of a product's id that ends its address: enough to tell the shop's products apart. */
const idTail = (id: string) => id.slice(-6);

/** The last part of a product's address: "luxury-bag-1ff425". The name is only for people, see findBySlug. */
export function productSlug(product: { id: string; name: string }): string {
  const words = product.name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return words ? `${words}-${idTail(product.id)}` : idTail(product.id);
}

/** A product's own page. */
export const productPath = (product: { id: string; name: string }) => `/products/${productSlug(product)}`;

/** The product an address belongs to, also after its name was changed. */
export function findBySlug<T extends { id: string }>(products: T[], slug: string): T | undefined {
  const tail = slug.split('-').pop()?.toLowerCase();
  return products.find((product) => idTail(product.id) === tail);
}

/** What the courier charges, in taka. Shown in the order form and added to the order's total. */
export const DELIVERY_AREAS = [
  { id: 'inside', label: 'ঢাকার ভিতরে', charge: 80 },
  { id: 'outside', label: 'ঢাকার বাইরে', charge: 120 },
] as const;

export type DeliveryArea = (typeof DELIVERY_AREAS)[number];

/** One product of an order. `price` is of one piece; an old saved cart may not have it. */
export type OrderLine = { name: string; type?: string; options: ChosenOption[]; quantity: number; price?: number };

export type OrderDetails = { name: string; phone: string; address: string; note: string; area: DeliveryArea };

/** The price of all pieces, or undefined when a line has no price. */
export function orderTotal(lines: OrderLine[]): number | undefined {
  let total = 0;
  for (const { price, quantity } of lines) {
    if (price === undefined) return undefined;
    total += Math.round(price) * quantity;
  }
  return total;
}

/** The WhatsApp message of an order: its products and prices, the total with delivery, and where to send it. */
export function orderMessage(lines: OrderLine[], { name, phone, address, note, area }: OrderDetails): string {
  const products = lines.map(({ name: product, type, options, quantity, price }, index) => {
    const chosen = optionsText(options);
    const cost =
      price === undefined
        ? `${quantity} pcs`
        : `${quantity} pcs x ৳${Math.round(price)} = ৳${Math.round(price) * quantity}`;
    return [
      `${index + 1}. ${product}${type ? ` [${isPreOrder(type) ? 'Pre-Order' : 'Stock'}]` : ''}`,
      ...(chosen ? [`   ${chosen}`] : []),
      `   ${cost}`,
    ].join('\n');
  });
  const total = orderTotal(lines);
  return [
    'Hi, I want to order',
    '',
    ...products,
    '',
    `Delivery (${area.label}): ৳${area.charge}`,
    ...(total === undefined ? [] : [`*Total: ৳${total + area.charge}*`]),
    '',
    `Name: ${name}`,
    `Phone: ${phone}`,
    `Address: ${address}`,
    ...(note ? [`Note: ${note}`] : []),
  ].join('\n');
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

/** Opens WhatsApp with the order's message filled in. The customer sends it there. */
export function sendWhatsAppOrder(text: string) {
  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
  // Some in-app browsers (Facebook, Instagram) block new windows: open WhatsApp in this tab then.
  const opened = window.open(url, '_blank');
  if (opened) opened.opener = null;
  else window.location.href = url;
}
