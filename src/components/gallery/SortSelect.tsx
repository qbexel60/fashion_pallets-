'use client';

import { ArrowUpDown } from 'lucide-react';
import { useUrlParam, type Address } from './useUrlParam';
import { SORT_LABEL, SORT_ORDERS, type SortOrder } from '@/lib/gallery-shared';

const isSortOrder = (value: string | null): value is SortOrder => SORT_ORDERS.includes(value as SortOrder);

/** The list's order, kept in the address (?sort=most-sold); newest when not set */
export function useSortOrder(address: Address) {
  const [sort, setSort] = useUrlParam(address, 'sort', SORT_ORDERS);
  const change = (value: SortOrder) => setSort(value === 'newest' ? null : value);
  return [sort ?? 'newest', change] as const;
}

/** Newest / Oldest / Most sold / Least sold, beside a search box */
export default function SortSelect({
  value,
  onChange,
  label,
}: {
  value: SortOrder;
  onChange: (value: SortOrder) => void;
  label: string;
}) {
  return (
    <div className="relative shrink-0">
      <ArrowUpDown className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
      <select
        value={value}
        onChange={(e) => {
          if (isSortOrder(e.target.value)) onChange(e.target.value);
        }}
        aria-label={label}
        // 16px text on phones: iPhones zoom the page into any smaller field when it is tapped
        className="cursor-pointer appearance-none rounded-full bg-white/[0.06] py-2.5 pl-10 pr-4 font-sans text-base text-white outline-none ring-1 ring-white/10 transition [color-scheme:dark] hover:bg-white/[0.09] focus:ring-white/30 sm:text-sm"
      >
        {SORT_ORDERS.map((order) => (
          <option key={order} value={order} className="bg-neutral-900 text-white">
            {SORT_LABEL[order]}
          </option>
        ))}
      </select>
    </div>
  );
}
