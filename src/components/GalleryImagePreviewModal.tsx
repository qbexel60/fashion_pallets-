'use client';

import { useEffect } from 'react';
import { motion } from 'framer-motion';
import Image from 'next/image';
import { X } from 'lucide-react';

interface ModalProps {
  image: string;
  alt?: string;
  onClose: () => void;
}

export default function GalleryImagePreviewModal({ image, alt = 'Gallery image', onClose }: ModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        className="relative w-full max-w-3xl h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <Image src={image} alt={alt} fill unoptimized className="object-contain" sizes="100vw" />
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 text-white bg-black bg-opacity-50 rounded-full p-2"
        >
          <X size={24} />
        </button>
      </motion.div>
    </motion.div>
  );
}
