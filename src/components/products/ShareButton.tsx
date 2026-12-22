'use client';

import { useEffect, useState } from 'react';
import { Share2 } from 'lucide-react';

/** Shares a page of the site with the phone's own share menu, or copies its link where there is none. */
export default function ShareButton({ path, title }: { path: string; title: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const share = async () => {
    const url = new URL(path, window.location.origin).href;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return; // the customer closed the menu
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Some in-app browsers block the clipboard: show the link to copy by hand.
      window.prompt('Copy this link', url);
    }
  };

  return (
    <button
      type="button"
      onClick={share}
      className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 text-sm font-medium text-white hover:bg-white/20"
    >
      <Share2 size={16} aria-hidden="true" />
      <span aria-live="polite">{copied ? 'Link copied' : 'Share'}</span>
    </button>
  );
}
