import { Play } from 'lucide-react';
import TabLink from './TabLink';
import type { GallerySection } from '@/lib/gallery-shared';
import { cn } from '@/lib/utils';

const TABS: { section: GallerySection; label: string }[] = [
  { section: 'preOrdered', label: 'Pre-orders' },
  { section: 'real', label: 'Real pictures' },
  { section: 'reviews', label: 'Reviews' },
  { section: 'videos', label: 'Videos' },
];

export default function GalleryHeader({
  active,
  counts,
}: {
  active: GallerySection;
  counts: { products: number; real: number; reviews: number; videos: number };
}) {
  return (
    <header className="pb-5 pt-4 sm:pb-10 sm:pt-10">
      <h1 className="text-4xl tracking-tight sm:text-6xl">Gallery</h1>
      <p className="mt-2 max-w-xl font-sans sm:mt-3 text-sm leading-relaxed text-white/55 sm:text-base">
        Every product we have brought from China, with real pictures after it arrived and what our customers said about
        it.
      </p>
      <dl className="mt-3 flex sm:mt-5 flex-wrap gap-x-6 gap-y-1 font-sans text-sm">
        {[
          [counts.products, 'products'],
          [counts.real, 'real pictures'],
          [counts.reviews, 'reviews'],
          [counts.videos, 'videos'],
        ].map(([n, label]) => (
          <div key={label} className="flex items-baseline gap-1.5">
            <dt className="order-2 text-white/45">{label}</dt>
            <dd className="font-semibold tabular-nums text-white">{n}</dd>
          </div>
        ))}
      </dl>
      <nav
        aria-label="Gallery sections"
        className="mt-5 flex w-full rounded-full sm:mt-7 sm:inline-flex sm:w-auto bg-white/[0.06] p-1 font-sans ring-1 ring-white/10"
      >
        {TABS.map((tab) => (
          <TabLink
            key={tab.section}
            href={`/gallery/${tab.section}`}
            aria-current={tab.section === active ? 'page' : undefined}
            className={cn(
              // At least 44 px tall on phones, for a thumb; from sm up as before. Up to 359 px wide (320 px
              // phones), less room beside each label, so all four fit inside the pill; up to 307 px (a Galaxy
              // Fold's cover screen, a phone set to its largest display size), smaller labels too.
              'flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2 py-2 text-[12.5px] font-medium transition max-[359px]:px-1 max-[307px]:px-0.5 max-[307px]:text-[11px] sm:min-h-0 sm:flex-none sm:px-5 sm:text-sm',
              tab.section === active
                ? 'bg-white text-black shadow-[0_2px_12px_rgba(255,255,255,0.15)]'
                : 'text-white/65 hover:text-white',
            )}
          >
            {tab.section === 'videos' && <Play className="h-3 w-3 fill-current" aria-hidden />}
            {tab.label}
          </TabLink>
        ))}
      </nav>
    </header>
  );
}
