'use client';

import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Columns on phones, from Tailwind's sm breakpoint (640px) and from its lg one (1024px) */
const COLUMN_COUNTS = [2, 3, 4] as const;

/** The space under each photo, as a share of the column's width (12-16px gaps on 170-300px columns) */
const GAP = 0.06;

/**
 * Every item sits in the grid's one row, in its column (--cN), moved down by the items above it there: their
 * heights (--yN column widths: a grid item's % margin counts in its column's width) and one gap each (--kN).
 * N is the number of columns on the screen: 2, 3 from sm, 4 from lg, with gaps of 12px, then 16px.
 * globals.css registers these properties as not inherited, which keeps restyling cheap as photos are added.
 */
const PLACE_ITEMS = [
  '*:[grid-row:1] *:[grid-column:var(--c2)] *:[margin-top:calc(var(--y2)*100%_+_var(--k2)*0.75rem)]',
  'sm:*:[grid-column:var(--c3)] sm:*:[margin-top:calc(var(--y3)*100%_+_var(--k3)*1rem)]',
  'lg:*:[grid-column:var(--c4)] lg:*:[margin-top:calc(var(--y4)*100%_+_var(--k4)*1rem)]',
].join(' ');

/** A height / width ratio to lay out with: a missing or broken one counts as square */
const usable = (ratio: number) => (Number.isFinite(ratio) && ratio > 0 ? ratio : 1);

/**
 * Puts each item in the column that is shortest so far, left first on a tie. The wall then reads roughly in
 * rows, and items added at the end never move the ones before them. For each item: its column (from 1), the
 * heights of the items above it in column widths, and how many there are.
 */
function placeInColumns(ratios: number[], columns: number) {
  const heights: number[] = Array(columns).fill(0);
  const tops: number[] = Array(columns).fill(0);
  const counts: number[] = Array(columns).fill(0);
  return ratios.map((ratio) => {
    let shortest = 0;
    for (let c = 1; c < columns; c++) if (heights[c] < heights[shortest] - 0.01) shortest = c;
    const place = { column: shortest + 1, top: tops[shortest], above: counts[shortest] };
    heights[shortest] += ratio + GAP;
    tops[shortest] += ratio;
    counts[shortest] += 1;
    return place;
  });
}

/**
 * Photos of different heights in 2, 3 or 4 columns (phone, tablet, computer), in order, each in the shortest
 * column so far. Unlike CSS columns, "Show more" adds photos below without moving the ones already seen.
 * The page's HTML holds each item once, and CSS places it for the screen's width, before any script runs.
 * `ratio` is an item's height / width. `children` renders an item (with its key) and gets its index in `items`
 * and a style for the item's outer element, which sets its place and its height.
 */
export default function Masonry<T>({
  items,
  ratio,
  children,
  className,
}: {
  items: T[];
  ratio: (item: T) => number;
  children: (item: T, index: number, style: CSSProperties) => ReactNode;
  className?: string;
}) {
  const styles = useMemo(() => {
    const ratios = items.map((item) => usable(ratio(item)));
    const layouts = COLUMN_COUNTS.map((columns) => placeInColumns(ratios, columns));
    return ratios.map((r, i) => {
      const style: Record<string, string | number> = { aspectRatio: `1 / ${Number(r.toFixed(5))}` };
      COLUMN_COUNTS.forEach((columns, l) => {
        const { column, top, above } = layouts[l][i];
        style[`--c${columns}`] = column;
        style[`--y${columns}`] = Number(top.toFixed(4));
        style[`--k${columns}`] = above;
      });
      return style as CSSProperties;
    });
  }, [items, ratio]);

  return (
    <div
      className={cn(
        'grid grid-cols-2 items-start gap-x-3 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4',
        PLACE_ITEMS,
        className,
      )}
    >
      {items.map((item, index) => children(item, index, styles[index]))}
    </div>
  );
}
