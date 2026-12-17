import React from 'react';
import Container from './Container';
import ShowcaseSection from './ShowcaseSection';
import { galleryCounts, galleryPhotos } from '@/lib/gallery';

const sections = [
  {
    title: 'Pre-Orders Gallery',
    description: `${galleryCounts().products} products pre-ordered so far, each with its real pictures and reviews`,
    images: galleryPhotos('preOrdered'),
    section: 'preOrdered',
  },
  {
    title: 'Real Pictures Gallery',
    description: 'Real pictures of pre-ordered products after arriving in Bangladesh',
    images: galleryPhotos('real'),
    section: 'real',
  },
  {
    title: 'Reviews',
    description: '1000+ reviews from our satisfied customers',
    images: galleryPhotos('reviews'),
    section: 'reviews',
  },
];

export default function BrandShowcase() {
  // Only show gallery sections that have photos
  const visible = sections.filter((s) => s.images.length > 0);
  if (visible.length === 0) return null;

  return (
    <div className="mt-8 font-sans">
      <Container>
        <h2 className="text-3xl font-bold mb-5 text-white  drop-shadow-[0_0_15px_rgba(255,255,255,0.7)]">
          How Strong as brand are we
        </h2>
        <div className='grid grid-cols-1 gap-10'>
          {visible.map((s) => (
            <ShowcaseSection
              key={s.section}
              title={s.title}
              description={s.description}
              images={s.images}
              section={s.section}
            />
          ))}
        </div>
      </Container>
    </div>
  );
}
