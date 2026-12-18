'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Image from 'next/image';
import { deleteIfUnsaved, rememberUpload } from './deleteUnsavedImages';
import { uploadImage } from './uploadImage';
import { imageOrPlaceholder } from '@/lib/placeholder';

type Props = {
  value: string;
  /** Called with the new image URL, or '' when the image is removed. */
  onChange: (url: string) => void;
  /** Told when an upload starts and ends, so the form can wait for it before saving. */
  onUploadingChange?: (uploading: boolean) => void;
  label?: string;
  required?: boolean;
  /** id of the file input, so the form can move focus to this field. */
  inputId?: string;
  /** A problem the form found with this field (e.g. no image yet), shown under it. */
  fieldError?: string;
};

// Only a full https link is taken from the link field. The server then checks it is on the shop's own storage.
function isHttpsLink(text: string) {
  try {
    return new URL(text).protocol === 'https:';
  } catch {
    return false;
  }
}

export default function ImageUpload({
  value,
  onChange,
  onUploadingChange,
  label = 'Image',
  required = false,
  inputId,
  fieldError,
}: Props) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  // What is typed in the link field. It is used on Enter or when the field loses focus, not on every key.
  const [linkText, setLinkText] = useState('');
  // The last link taken from the link field. A link to another site can't go through the image optimizer,
  // so its preview loads the link directly.
  const [linkedUrl, setLinkedUrl] = useState('');
  const errorId = useId();
  const latestValue = useRef(value);
  const mounted = useRef(true);

  useEffect(() => {
    latestValue.current = value;
  }, [value]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // so the same photo can be picked again
    if (!file) return;

    setError('');
    setUploading(true);
    onUploadingChange?.(true);
    try {
      const url = await uploadImage(file);
      rememberUpload(url);
      if (!mounted.current) {
        // The form was closed during the upload, so nothing will save this photo.
        deleteIfUnsaved([url]);
        return;
      }
      // Replace the image the field shows now, which may have changed during the upload.
      const previous = latestValue.current;
      if (previous && previous !== url) deleteIfUnsaved([previous]);
      onChange(url);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
    }
  };

  const applyLink = () => {
    const link = linkText.trim();
    if (!link) return;
    if (!isHttpsLink(link)) {
      setError('Please paste the full link, starting with https://');
      return;
    }
    setError('');
    setLinkText('');
    setLinkedUrl(link);
    onChange(link);
  };

  const removeImage = () => {
    if (!window.confirm('Remove this photo?')) return;
    deleteIfUnsaved([value]);
    onChange('');
  };

  const shownError = error || fieldError;

  return (
    <div>
      <label className="block text-sm font-medium text-gray-300 mb-2">
        {label} {required && '*'}
      </label>

      {value && (
        <div className="mb-3 relative w-full sm:w-48 h-48 rounded-lg overflow-hidden border border-white/20">
          <Image
            src={imageOrPlaceholder(value)}
            alt={`${label} preview`}
            fill
            // The photo's width inside the preview's 1px border: 190px from 640px up (sm:w-48); on phones the window
            // minus 68px (the page's px-4, ProductForm's border and p-4, and this border). Update with that layout.
            sizes="(min-width: 640px) 190px, calc(100vw - 68px)"
            unoptimized={value === linkedUrl}
            className="object-cover"
          />
          <button
            type="button"
            onClick={removeImage}
            aria-label={`Remove ${label.toLowerCase()}`}
            className="group absolute top-0 right-0 flex h-11 w-11 items-center justify-center focus:outline-none"
          >
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-sm text-white shadow group-hover:bg-red-700 group-focus-visible:ring-2 group-focus-visible:ring-white"
            >
              ✕
            </span>
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4">
        <label
          className={`relative flex-1 rounded-lg has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-purple-500 ${
            uploading ? 'cursor-wait' : 'cursor-pointer'
          }`}
        >
          <input
            id={inputId}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            disabled={uploading}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={shownError ? errorId : undefined}
            className="sr-only"
          />
          <div
            className={`px-4 py-3 bg-white/10 border rounded-lg text-white hover:bg-white/20 transition-colors text-center text-sm sm:text-base ${
              fieldError ? 'border-red-500' : 'border-white/20'
            } ${uploading ? 'opacity-50' : ''}`}
          >
            {uploading ? 'Uploading...' : value ? 'Change Image' : 'Upload Image'}
          </div>
        </label>

        {!value && !uploading && (
          <input
            type="url"
            value={linkText}
            onChange={(e) => {
              setLinkText(e.target.value);
              setError('');
            }}
            onBlur={applyLink}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                // Enter would otherwise submit the whole form.
                e.preventDefault();
                applyLink();
              }
            }}
            placeholder="Or paste image link"
            aria-label={`${label} link`}
            autoComplete="off"
            className="flex-1 px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm sm:text-base"
          />
        )}
      </div>

      {shownError && (
        <p id={errorId} role="alert" className="mt-2 text-sm text-red-400">
          {shownError}
        </p>
      )}
    </div>
  );
}
