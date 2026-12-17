'use client';

import { useEffect, useState } from 'react';

/** A choice kept in the page address (?name=value), so it is still there after going back. Null when not set. */
export function useUrlParam<T extends string>(name: string, allowed: readonly T[]) {
  const [value, setValue] = useState<T | null>(null);

  useEffect(() => {
    const found = new URLSearchParams(window.location.search).get(name);
    if (allowed.includes(found as T)) setValue(found as T);
  }, [name, allowed]);

  const change = (next: T | null) => {
    setValue(next);
    const url = new URL(window.location.href);
    if (next === null) url.searchParams.delete(name);
    else url.searchParams.set(name, next);
    window.history.replaceState(window.history.state, '', url);
  };

  return [value, change] as const;
}
