'use client';

import { Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function SearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative min-w-0 flex-1 sm:w-72 sm:flex-none">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
      <input
        type="text"
        inputMode="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        // 16px text on phones: iPhones zoom the page into any smaller field when it is tapped
        className={cn(
          'w-full rounded-full bg-white/[0.06] py-2.5 pl-11 font-sans text-base text-white outline-none ring-1 ring-white/10 transition placeholder:text-white/40 focus:bg-white/[0.09] focus:ring-white/30 sm:text-sm',
          value ? 'pr-12' : 'pr-4',
        )}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-white/50 hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
