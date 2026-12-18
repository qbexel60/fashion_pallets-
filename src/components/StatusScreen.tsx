import type { ReactNode } from 'react';
import { IoLogoWhatsapp } from 'react-icons/io';

/** The shop's WhatsApp chat, for when the site itself fails. */
export const SHOP_WHATSAPP_URL = 'https://wa.me/8801943415089';

const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

/** Purple pill, like the hero's buttons. */
export const primaryAction = `inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#8B34AA] px-8 py-3 text-base font-bold uppercase text-white transition hover:bg-[#8B34AA]/80 disabled:opacity-60 ${focusRing}`;
/** Black pill with a light edge. */
export const secondaryAction = `inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-black px-8 py-3 text-base font-bold uppercase text-white ring-1 ring-white/15 transition hover:bg-white/10 ${focusRing}`;
/** Quiet text link. */
export const textAction = `inline-flex min-h-11 items-center justify-center rounded-full px-4 text-sm text-white/65 underline-offset-4 transition hover:text-white hover:underline ${focusRing}`;

/** Black WhatsApp pill that opens a chat with the shop. */
export function WhatsAppAction() {
  return (
    <a href={SHOP_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={secondaryAction}>
      WhatsApp us
      <IoLogoWhatsapp className="text-xl" aria-hidden="true" />
    </a>
  );
}

/** A full-page message (error, page not found) in the site's style, with its buttons below. */
export default function StatusScreen({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <main className="container mx-auto flex min-h-[60vh] flex-col items-center justify-center px-4 py-16 text-center">
      <h1 className="text-4xl tracking-tight sm:text-5xl">{title}</h1>
      <p className="mt-4 max-w-md font-sans text-base leading-relaxed text-white/65 sm:text-lg">{text}</p>
      <div className="mt-8 flex w-full max-w-xs flex-col items-stretch gap-3 font-sans sm:w-auto sm:max-w-none sm:flex-row sm:items-center sm:justify-center">
        {children}
      </div>
    </main>
  );
}
