'use client';

import { useEffect, useState } from 'react';

/**
 * This year. Static pages are built once, so the server passes the year it rendered in: the first
 * render matches the HTML (no hydration mismatch), then the browser's clock takes over.
 */
export default function CurrentYear({ initial }: { initial: number }) {
  const [year, setYear] = useState(initial);
  useEffect(() => setYear(new Date().getFullYear()), []);
  return <>{year}</>;
}
