'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Image from 'next/image';
import { deleteIfUnsaved, rememberUpload } from './deleteUnsavedImages';
import { UploadError, uploadImage } from './uploadImage';
import { imageOrPlaceholder } from '@/lib/placeholder';

type Props = {
  value: string[];
  /**
   * Adds newly uploaded photos to the end of the list. Uploads finish later, so this must change the form's
   * latest list (a functional state update), not the `value` it had when the photos were picked.
   */
  onAdd: (urls: string[]) => void;
  /** Removes the photo `url`, shown at `index`, from the form's latest list. */
  onRemove: (url: string, index: number) => void;
  /** Told when uploads start and end, so the form can wait for them before saving. */
  onUploadingChange?: (uploading: boolean) => void;
  label?: string;
};

// React keys for the photos: the URL, numbered when the same URL is in the list more than once.
function photoKeys(urls: string[]) {
  const seen = new Map<string, number>();
  return urls.map((url) => {
    const count = seen.get(url) ?? 0;
    seen.set(url, count + 1);
    return count ? `${url}#${count}` : url;
  });
}

export default function MultipleImageUpload({
  value,
  onAdd,
  onRemove,
  onUploadingChange,
  label = 'Additional Images',
}: Props) {
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [error, setError] = useState('');
  const errorId = useId();
  const mounted = useRef(true);
  const uploading = progress !== null;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ''; // so the same photos can be picked again
    if (files.length === 0) return;

    setError('');
    onUploadingChange?.(true);
    let added = 0;
    let problem = '';
    try {
      // One at a time, each added to the form as soon as it is uploaded, so a later failure keeps the earlier ones.
      for (let i = 0; i < files.length && mounted.current; i++) {
        setProgress({ current: i + 1, total: files.length });
        try {
          const url = await uploadImage(files[i]);
          rememberUpload(url);
          if (!mounted.current) {
            // The form was closed during the upload, so nothing will save this photo.
            deleteIfUnsaved([url]);
            break;
          }
          onAdd([url]);
          added++;
        } catch (err) {
          problem = problem || (err instanceof Error && err.message) || 'Upload failed. Please try again.';
          if (err instanceof UploadError && err.stopBatch) break;
        }
      }
    } finally {
      setProgress(null);
      onUploadingChange?.(false);
    }

    const missed = files.length - added;
    if (missed > 0 && problem) {
      setError(files.length === 1 ? problem : `${missed} of ${files.length} photos were not added. ${problem}`);
    }
  };

  const removeImage = (url: string, index: number) => {
    if (!window.confirm('Remove this photo?')) return;
    deleteIfUnsaved([url]);
    onRemove(url, index);
  };

  const keys = photoKeys(value);

  return (
    <div>
      <label className="block text-sm font-medium text-gray-300 mb-2">{label}</label>

      {value.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mb-3">
          {value.map((url, index) => (
            <div
              key={keys[index]}
              className="relative w-full h-20 sm:h-24 rounded-lg overflow-hidden border border-white/20"
            >
              <Image
                src={imageOrPlaceholder(url)}
                alt={`Additional image ${index + 1}`}
                fill
                // The photo's width inside a tile's 1px border. Phones: (window - 66px of page and ProductForm padding
                // and border - the 12px gap) / 2 - 2px. From 640px up: the page container (640, 768, 1024px and up),
                // ProductForm's 896px cap and p-6, and 3 or 4 columns. Update with that layout.
                sizes="(min-width: 1024px) 201px, (min-width: 768px) 161px, (min-width: 640px) 176px, calc(50vw - 41px)"
                className="object-cover"
              />
              {/* Always visible, and only in the corner: a tap on the photo itself must not remove it. */}
              <button
                type="button"
                onClick={() => removeImage(url, index)}
                aria-label={`Remove additional image ${index + 1}`}
                className="group absolute top-0 right-0 flex h-10 w-10 items-center justify-center focus:outline-none"
              >
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-red-600 text-sm text-white shadow group-hover:bg-red-700 group-focus-visible:ring-2 group-focus-visible:ring-white"
                >
                  ✕
                </span>
              </button>
            </div>
          ))}
        </div>
      )}

      <label
        className={`relative inline-block rounded-lg has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-purple-500 ${
          uploading ? 'cursor-wait' : 'cursor-pointer'
        }`}
      >
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileChange}
          disabled={uploading}
          aria-describedby={error ? errorId : undefined}
          className="sr-only"
        />
        <div
          className={`px-4 py-2.5 bg-white/10 border border-white/20 rounded-lg text-white hover:bg-white/20 transition-colors text-center text-sm ${
            uploading ? 'opacity-50' : ''
          }`}
        >
          {progress
            ? progress.total > 1
              ? `Uploading ${progress.current} of ${progress.total}...`
              : 'Uploading...'
            : '+ Add Image'}
        </div>
      </label>

      {error && (
        <p id={errorId} role="alert" className="mt-2 text-sm text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
