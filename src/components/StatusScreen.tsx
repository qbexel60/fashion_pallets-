import type { ReactNode } from 'react';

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

/**
 * The WhatsApp logo of react-icons' IoLogoWhatsapp, drawn the same way. Inline because these error pages' scripts
 * load on every page, and react-icons would add its runtime and an extra file to them.
 */
function WhatsAppIcon() {
  return (
    <svg
      stroke="currentColor"
      fill="currentColor"
      strokeWidth="0"
      viewBox="0 0 512 512"
      className="text-xl"
      aria-hidden="true"
      height="1em"
      width="1em"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M260.062 32C138.605 32 40.134 129.701 40.134 250.232c0 41.23 11.532 79.79 31.559 112.687L32 480l121.764-38.682c31.508 17.285 67.745 27.146 106.298 27.146C381.535 468.464 480 370.749 480 250.232 480 129.701 381.535 32 260.062 32zm109.362 301.11c-5.174 12.827-28.574 24.533-38.899 25.072-10.314.547-10.608 7.994-66.84-16.434-56.225-24.434-90.052-83.844-92.719-87.67-2.669-3.812-21.78-31.047-20.749-58.455 1.038-27.413 16.047-40.346 21.404-45.725 5.351-5.387 11.486-6.352 15.232-6.413 4.428-.072 7.296-.132 10.573-.011 3.274.124 8.192-.685 12.45 10.639 4.256 11.323 14.443 39.153 15.746 41.989 1.302 2.839 2.108 6.126.102 9.771-2.012 3.653-3.042 5.935-5.961 9.083-2.935 3.148-6.174 7.042-8.792 9.449-2.92 2.665-5.97 5.572-2.9 11.269 3.068 5.693 13.653 24.356 29.779 39.736 20.725 19.771 38.598 26.329 44.098 29.317 5.515 3.004 8.806 2.67 12.226-.929 3.404-3.599 14.639-15.746 18.596-21.169 3.955-5.438 7.661-4.373 12.742-2.329 5.078 2.052 32.157 16.556 37.673 19.551 5.51 2.989 9.193 4.529 10.51 6.9 1.317 2.38.901 13.531-4.271 26.359z" />
    </svg>
  );
}

/** Black WhatsApp pill that opens a chat with the shop. */
export function WhatsAppAction() {
  return (
    <a href={SHOP_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={secondaryAction}>
      WhatsApp us
      <WhatsAppIcon />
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
