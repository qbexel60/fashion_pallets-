import type { Metadata } from 'next';
// Not next/link: this page's content is part of every page's payload, see LayoutLink
import LayoutLink from '@/components/LayoutLink';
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
      <LayoutLink href="/products/list" className={primaryAction}>
        Shop products
      </LayoutLink>
      <LayoutLink href="/gallery/preOrdered" className={secondaryAction}>
        See the gallery
      </LayoutLink>
      <LayoutLink href="/" className={textAction}>
        Go home
      </LayoutLink>
    </StatusScreen>
  );
}
