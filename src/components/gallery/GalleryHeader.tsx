import TabLink from './TabLink';
import type { GalleryKind } from '@/lib/gallery-shared';
import { cn } from '@/lib/utils';

const TABS: { kind: GalleryKind; label: string }[] = [
  { kind: 'preOrdered', label: 'Pre-orders' },
  { kind: 'real', label: 'Real pictures' },
  { kind: 'reviews', label: 'Reviews' },
];

export default function GalleryHeader({
  active,
  counts,
}: {
  active: GalleryKind;
  counts: { products: number; real: number; reviews: number };
}) {
  return (
    <header className="pb-5 pt-4 sm:pb-10 sm:pt-10">
      <h1 className="text-4xl tracking-tight sm:text-6xl">Gallery</h1>
      <p className="mt-2 max-w-xl font-sans sm:mt-3 text-sm leading-relaxed text-white/55 sm:text-base">
        Every product we have brought from China, with real pictures after it arrived and what our
        customers said about it.
      </p>
      <dl className="mt-3 flex sm:mt-5 flex-wrap gap-x-6 gap-y-1 font-sans text-sm">
        {[
          [counts.products, 'products'],
          [counts.real, 'real pictures'],
          [counts.reviews, 'reviews'],
        ].map(([n, label]) => (
          <div key={label} className="flex items-baseline gap-1.5">
            <dt className="order-2 text-white/45">{label}</dt>
            <dd className="font-semibold tabular-nums text-white">{n}</dd>
          </div>
        ))}
      </dl>
      <nav
        aria-label="Gallery sections"
        className="mt-5 inline-flex rounded-full sm:mt-7 bg-white/[0.06] p-1 font-sans ring-1 ring-white/10"
      >
        {TABS.map((tab) => (
          <TabLink
            key={tab.kind}
            href={`/gallery/${tab.kind}`}
            aria-current={tab.kind === active ? 'page' : undefined}
            className={cn(
              'rounded-full px-4 py-2 text-[13px] font-medium transition sm:px-5 sm:text-sm',
              tab.kind === active
                ? 'bg-white text-black shadow-[0_2px_12px_rgba(255,255,255,0.15)]'
                : 'text-white/65 hover:text-white',
            )}
          >
            {tab.label}
          </TabLink>
        ))}
      </nav>
    </header>
  );
}
