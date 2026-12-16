'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';
import Modal from './GalleryImagePreviewModal';
import type { SectionImage } from '@/constants/SectionImages';
import GalleryNavigation from './GalleryNavigations';

interface GalleryProps {
  section: string;
  images: SectionImage[];
}

const PAGE_SIZE = 40;

export default function Gallery({ section, images }: GalleryProps) {
  const [selectedImage, setSelectedImage] = useState<SectionImage | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});

  if (!images.length) {
    return (
      <div className="p-4 text-center text-gray-500">
        No images available for this section.
      </div>
    );
  }

  const visible = images.slice(0, visibleCount);

  return (
    <div className="container mx-auto px-4 py-8">
      <div>
        <GalleryNavigation />
        <h2 className="text-2xl font-semibold mb-2">
          {section === 'reviews'
            ? 'Reviews'
            : section === 'real'
            ? 'Real Pictures'
            : 'Pre-Orders'}{' '}
          Gallery
        </h2>
        <p className="text-gray-400 mb-8">{images.length} photos</p>
      </div>
      <motion.div
        className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {visible.map((img, index) => (
          <motion.button
            type="button"
            key={img.url}
            className="relative aspect-[3/4] overflow-hidden rounded-lg shadow-lg cursor-pointer"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setSelectedImage(img)}
          >
            {!loaded[img.url] && <div className="absolute inset-0 bg-white/10 animate-pulse" />}
            <Image
              src={img.thumb ?? img.url}
              alt={img.name}
              fill
              unoptimized
              className={`object-cover transition-opacity duration-300 ${
                loaded[img.url] ? 'opacity-100' : 'opacity-0'
              }`}
              priority={index < 4}
              onLoad={() => setLoaded((prev) => ({ ...prev, [img.url]: true }))}
            />
          </motion.button>
        ))}
      </motion.div>

      {visibleCount < images.length && (
        <div className="flex justify-center mt-8">
          <button
            type="button"
            onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
            className="px-6 py-2.5 rounded-full font-medium bg-[#B947C7] text-white hover:scale-105 transition-transform"
          >
            Show more ({images.length - visibleCount} left)
          </button>
        </div>
      )}

      <AnimatePresence mode="wait">
        {selectedImage && (
          <Modal
            image={selectedImage.url}
            alt={selectedImage.name}
            onClose={() => setSelectedImage(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
