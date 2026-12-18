'use client';

import React from 'react';
import Container from './Container';
import ShowcaseSection from './ShowcaseSection';
import { photoThumb, type ShortPhoto } from './home-data';
import type { GalleryKind } from '@/lib/gallery-shared';

/** The newest photos of each gallery (at most 3), and how many products were pre-ordered */
export type ShowcaseData = Record<GalleryKind, ShortPhoto[]> & { products: number };

const sections: { section: GalleryKind; title: string; description: (products: number) => string }[] = [
  {
    section: 'preOrdered',
    title: 'Pre-Orders Gallery',
    description: (products) => `${products} products pre-ordered so far, each with its real pictures and reviews`,
  },
  {
    section: 'real',
    title: 'Real Pictures Gallery',
    description: () => 'Real pictures of pre-ordered products after arriving in Bangladesh',
  },
  {
    section: 'reviews',
    title: 'Reviews',
    description: () => '1000+ reviews from our satisfied customers',
  },
];

export default function BrandShowcase(showcase: ShowcaseData) {
  // Only show gallery sections that have photos
  const visible = sections.filter((s) => showcase[s.section].length > 0);
  if (visible.length === 0) return null;

  return (
    <div className="mt-8 font-sans">
      <Container>
        <h2 className="text-3xl font-bold mb-5 text-white  drop-shadow-[0_0_15px_rgba(255,255,255,0.7)]">
          How Strong as brand are we
        </h2>
        <div className="grid grid-cols-1 gap-10">
          {visible.map((s) => (
            <ShowcaseSection
              key={s.section}
              title={s.title}
              description={s.description(showcase.products)}
              images={showcase[s.section].map((photo) => ({
                thumb: photoThumb(s.section, photo),
                width: photo[1],
                height: photo[2],
              }))}
              section={s.section}
            />
          ))}
        </div>
      </Container>
    </div>
  );
}
