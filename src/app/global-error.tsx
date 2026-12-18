'use client';

import { useEffect } from 'react';
import StatusScreen, { WhatsAppAction, primaryAction, textAction } from '@/components/StatusScreen';
import './globals.css';

/**
 * Shown when the root layout itself fails (navbar, cart or footer), so it brings its own html and body.
 * Try again reloads the whole page, because the layout around it is gone.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen bg-[#030507] font-sans text-white antialiased">
        <title>Something went wrong · Fashion Palette BD</title>
        <div className="fixed inset-0 -z-10 [background:radial-gradient(125%_125%_at_50%_10%,#000_40%,#B947C7_100%)]" />
        <StatusScreen
          title="Something went wrong"
          text="The site didn't load. Please try again, or message us on WhatsApp."
        >
          <button type="button" onClick={() => window.location.reload()} className={primaryAction}>
            Try again
          </button>
          <WhatsAppAction />
          {/* A plain link on purpose: a full page load, in case the app itself is what failed */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className={textAction}>
            Go home
          </a>
        </StatusScreen>
      </body>
    </html>
  );
}
