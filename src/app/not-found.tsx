import type { Metadata } from 'next';
import Link from 'next/link';
import StatusScreen, { primaryAction, secondaryAction, textAction } from '@/components/StatusScreen';

export const metadata: Metadata = {
  title: 'Page not found · Fashion Palette BD',
};

/** Unknown addresses, and gallery pages for products or sections that don't exist. */
export default function NotFound() {
  return (
    <StatusScreen
      title="Page not found"
      text="This page doesn't exist or has moved. Our products and gallery are still here."
    >
      <Link href="/products/list" className={primaryAction}>
        Shop products
      </Link>
      <Link href="/gallery/preOrdered" className={secondaryAction}>
        See the gallery
      </Link>
      <Link href="/" className={textAction}>
        Go home
      </Link>
    </StatusScreen>
  );
}
