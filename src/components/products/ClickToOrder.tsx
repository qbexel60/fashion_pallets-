'use client';
import React from 'react';
import Link, { useLinkStatus } from 'next/link';
import { photoSrcSet } from '@/lib/gallery-shared';
import Container from '../Container';
import { ArrowRightIcon } from '../HomeIcons';

/** How many products each tab of the shop has */
export type ShopCounts = { stock: number; preOrder: number };

const GALLERY = 'https://pub-eb71238d18534cf6afe3735eac0beddc.r2.dev/gallery/preOrdered';

const CARDS = [
  {
    // prefetch below: each card loads its own page (?tab=stock is a page of its own, see the rewrite in
    // next.config.ts). Without it Next.js keeps one prefetch per path for both cards and the menu's Products link,
    // and a tap waits for the network.
    href: '/products/list?tab=stock',
    count: 'stock',
    title: 'Ready Stock',
    delivery: '1–2 days in Dhaka',
    card: 'from-[#084a2d] to-[#0f7a4c]',
    pill: 'bg-[#19e08a] text-[#04140c]',
    photo: { thumb: `${GALLERY}/48ad37bce37cb990-thumb.webp`, width: 800, height: 800 },
    // Zoomed in on the bag
    crop: 'scale-[1.29] origin-[52%_85%]',
  },
  {
    href: '/products/list?tab=pre-order',
    count: 'preOrder',
    title: 'Pre-Order',
    delivery: 'After 30 days',
    card: 'from-[#4a1160] to-[#7d2ba0]',
    pill: 'bg-[#d06bff] text-[#17021f]',
    photo: { thumb: `${GALLERY}/12cee714f611b0fd-thumb.webp`, width: 1440, height: 1440 },
    crop: 'scale-[1.29] origin-[62%_80%]',
  },
] as const;

/** The card's button, with a spinner while its page is loading. Must be rendered inside the Link. */
function ShopPill({ className }: { className: string }) {
  const { pending } = useLinkStatus();
  return (
    <span
      className={`mt-2.5 inline-flex h-11 w-[104px] items-center justify-center gap-2 rounded-full text-[15px] font-bold ${className}`}
    >
      Shop
      {pending ? (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      ) : (
        <ArrowRightIcon />
      )}
    </span>
  );
}

export default function ClickToOrder({ counts }: { counts: ShopCounts }) {
  return (
    <Container>
      <div className="mt-2 py-5 font-sans">
        <h2 className="mb-5 text-center text-[27px] font-bold leading-9 text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.35)] md:text-3xl">
          Available Products
        </h2>
        <div className="grid gap-3.5 md:grid-cols-2 md:gap-5">
          {CARDS.map(({ href, count, title, delivery, card, pill, photo, crop }) => (
            <Link
              key={href}
              href={href}
              prefetch
              className={`relative block h-[186px] overflow-hidden rounded-[22px] bg-gradient-to-r ${card} to-60% text-white transition-transform duration-200 hover:scale-[1.02] md:h-60`}
            >
              <span className="sc-photo">
                {/* eslint-disable-next-line @next/next/no-img-element -- an R2 thumbnail, in the size the card needs */}
                <img
                  src={photo.thumb}
                  srcSet={photoSrcSet(photo)}
                  sizes="(min-width: 768px) 500px, 80vw"
                  width={600}
                  height={600}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className={`h-full w-full object-cover ${crop}`}
                />
              </span>
              <span className="absolute inset-y-0 left-[18px] flex flex-col justify-center gap-[3px] text-sm leading-[19px] md:left-7">
                <span className="text-[22px] font-bold leading-7 md:text-[26px] md:leading-8">{title}</span>
                <span>
                  {counts[count]} product{counts[count] === 1 ? '' : 's'}
                </span>
                <span>{delivery}</span>
                <ShopPill className={pill} />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </Container>
  );
}
