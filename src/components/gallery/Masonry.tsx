'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Columns from each screen width up, widest first: Tailwind's lg and sm breakpoints; 2 below them */
const BREAKPOINTS = [
  ['(min-width: 1024px)', 4],
  ['(min-width: 640px)', 3],
] as const;
const PHONE_COLUMNS = 2;

/** [columns, classes]: before the page's scripts run, CSS shows the layout that fits the screen */
const LAYOUTS_BY_CSS: readonly (readonly [number, string])[] = [
  [2, 'flex sm:hidden'],
  [3, 'hidden sm:flex lg:hidden'],
  [4, 'hidden lg:flex'],
];

/** The space under each photo, as a share of the column's width (12-16px gaps on 170-300px columns) */
const GAP = 0.06;

let mediaLists: MediaQueryList[] | null = null;
const breakpointLists = () => (mediaLists ??= BREAKPOINTS.map(([query]) => window.matchMedia(query)));

function columnsNow() {
  const lists = breakpointLists();
  const index = lists.findIndex((list) => list.matches);
  return index === -1 ? PHONE_COLUMNS : BREAKPOINTS[index][1];
}

function subscribe(onChange: () => void) {
  const lists = breakpointLists();
  for (const list of lists) {
    if (list.addEventListener) list.addEventListener('change', onChange);
    else list.addListener(onChange); // Safari before 14
  }
  return () => {
    for (const list of lists) {
      if (list.removeEventListener) list.removeEventListener('change', onChange);
      else list.removeListener(onChange);
    }
  };
}

/**
 * Puts each item in the column that is shortest so far, left first on a tie. The wall then reads roughly in
 * rows, and items added at the end never move the ones before them.
 */
function placeInColumns<T>(items: T[], columns: number, ratio: (item: T) => number) {
  const heights: number[] = Array(columns).fill(0);
  const placed = Array.from({ length: columns }, () => [] as { item: T; index: number }[]);
  items.forEach((item, index) => {
    let shortest = 0;
    for (let c = 1; c < columns; c++) if (heights[c] < heights[shortest] - 0.01) shortest = c;
    placed[shortest].push({ item, index });
    const r = ratio(item);
    heights[shortest] += (Number.isFinite(r) && r > 0 ? r : 1) + GAP;
  });
  return placed;
}

/**
 * Photos of different heights in 2, 3 or 4 columns (phone, tablet, computer), in order, each in the shortest
 * column so far. Unlike CSS columns, "Show more" adds photos below without moving the ones already seen.
 * `ratio` is an item's height / width; `children` renders an item (with its key) and gets its index in `items`.
 */
export default function Masonry<T>({
  items,
  ratio,
  children,
  className,
}: {
  items: T[];
  ratio: (item: T) => number;
  children: (item: T, index: number) => ReactNode;
  className?: string;
}) {
  // Unknown on the server: its HTML holds the layout for each screen width and CSS shows the right one.
  // In the browser only that one is kept (the same elements, so nothing moves) and it follows the screen's width.
  const columns = useSyncExternalStore(subscribe, columnsNow, () => null);
  const layouts = columns === null ? LAYOUTS_BY_CSS : [[columns, 'flex'] as const];

  return (
    <>
      {layouts.map(([count, show]) => (
        <div key={count} className={cn(show, 'items-start gap-3 sm:gap-4', className)}>
          {placeInColumns(items, count, ratio).map((column, c) => (
            <div key={c} className="flex min-w-0 flex-1 flex-col gap-3 sm:gap-4">
              {column.map(({ item, index }) => children(item, index))}
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
