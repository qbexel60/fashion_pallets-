import { z } from 'zod';

/*
 * The contact form's rules. The form (in the browser) and /api/send (on the server) both use this
 * schema, so the server accepts exactly what the form allows. Keep this file free of browser-only
 * and server-only code.
 */

/** Name of the hidden honeypot field: people never see it, bots that fill in every field do. */
export const CONTACT_HONEYPOT = 'website';

const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯';

/**
 * What people put between the digits of a number: spaces, dots, brackets and dashes (also the Unicode ones), plus the
 * invisible direction marks phones add to a number copied from WhatsApp or Contacts (U+200B-200F, U+202A-202E,
 * U+2060-2069, soft hyphen).
 */
const PHONE_FILLER = /[\s().\u00ad\u2010-\u2015\u2212\u200b-\u200f\u202a-\u202e\u2060-\u2069-]/g;

/** Bangla digits become 0-9, and everything in PHONE_FILLER is dropped. */
function cleanPhone(value: string): string {
  return value.replace(/[০-৯]/g, (digit) => String(BANGLA_DIGITS.indexOf(digit))).replace(PHONE_FILLER, '');
}

/**
 * A Bangladeshi mobile number: 01XXXXXXXXX (013 to 019), optionally after +88, 88 or 0088 (also
 * written +880 1XXX...). The group is the number without its leading 0.
 */
const BD_MOBILE = /^(?:(?:\+|00)?880?)?0?(1[3-9]\d{8})$/;

const PHONE_MESSAGE = 'Enter a valid mobile number, like 01712 345678';
const EMAIL_MESSAGE = 'Enter a valid email, like example@gmail.com';

export const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Please enter your name')
    .max(50, 'Name is too long')
    // One line: the name goes into the email's subject
    .transform((name) => name.replace(/\s+/g, ' ')),
  email: z.string().trim().email(EMAIL_MESSAGE).max(254, EMAIL_MESSAGE),
  phone: z
    .string()
    .min(1, 'Please enter your phone number')
    .max(30, PHONE_MESSAGE)
    .transform(cleanPhone)
    .pipe(z.string().regex(BD_MOBILE, PHONE_MESSAGE))
    // One format for the shop: +8801XXXXXXXXX
    .transform((phone) => `+880${BD_MOBILE.exec(phone)?.[1] ?? phone}`),
  message: z
    .string()
    .trim()
    .min(10, 'Please write at least 10 characters')
    .max(500, 'Please use 500 characters or fewer'),
});

/** The form's values after checking: trimmed, with the phone number as +8801XXXXXXXXX. */
export type ContactFormValues = z.output<typeof contactSchema>;
