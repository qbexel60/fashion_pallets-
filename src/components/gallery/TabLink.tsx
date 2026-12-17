'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ComponentProps } from 'react';

/** A gallery section tab that keeps the chosen type (?type=shoes) when moving to another section */
export default function TabLink({ href, ...props }: Omit<ComponentProps<typeof Link>, 'href'> & { href: string }) {
  const router = useRouter();
  return (
    <Link
      {...props}
      href={href}
      onClick={(e) => {
        const type = new URLSearchParams(window.location.search).get('type');
        if (!type || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        router.push(`${href}?type=${encodeURIComponent(type)}`);
      }}
    />
  );
}
