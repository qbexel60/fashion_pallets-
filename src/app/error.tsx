'use client';

import { useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import StatusScreen, { WhatsAppAction, primaryAction, textAction } from '@/components/StatusScreen';

/** Shown instead of a page that failed (for example the database was briefly unreachable). */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const [retrying, startTransition] = useTransition();

  useEffect(() => {
    console.error(error);
  }, [error]);

  function retry() {
    // Ask the server for the page again (reset alone would re-show the failed copy), then re-render it
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <StatusScreen
      title="Something went wrong"
      text="This page didn't load. Please try again, or message us on WhatsApp."
    >
      <button type="button" onClick={retry} disabled={retrying} className={primaryAction}>
        {retrying ? 'Trying…' : 'Try again'}
      </button>
      <WhatsAppAction />
      {/* A plain link on purpose: a full page load. A <Link> to the page that failed (the home page) would leave this
          screen up, because Next.js only clears it when the address changes. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className={textAction}>
        Go home
      </a>
    </StatusScreen>
  );
}
