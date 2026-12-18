import type { RegisterOptions } from 'react-hook-form';

/*
 * The contact form's rules: limits, patterns and messages. The form checks them in the browser with react-hook-form's
 * own rules (contactRules), and /api/send checks them again on the server with the zod schema built from the same
 * values (contact-schema.ts), so the server accepts exactly what the form allows. Keep this file free of zod (it
 * would go to every visitor's browser), and of browser-only and server-only code.
 */

/** Name of the hidden honeypot field: people never see it, bots that fill in every field do. */
export const CONTACT_HONEYPOT = 'website';

/** The form's fields, as typed. */
export type ContactFields = { name: string; email: string; phone: string; message: string };

export const NAME_MIN = 2;
export const NAME_MAX = 50;
export const EMAIL_MAX = 254;
export const PHONE_MAX = 30;
export const MESSAGE_MIN = 10;
export const MESSAGE_MAX = 500;

export const NAME_MESSAGE = 'Please enter your name';
export const NAME_TOO_LONG = 'Name is too long';
export const EMAIL_MESSAGE = 'Enter a valid email, like example@gmail.com';
export const PHONE_REQUIRED = 'Please enter your phone number';
export const PHONE_MESSAGE = 'Enter a valid mobile number, like 01712 345678';
export const MESSAGE_TOO_SHORT = 'Please write at least 10 characters';
export const MESSAGE_TOO_LONG = 'Please use 500 characters or fewer';

/** The email pattern of zod 3's z.string().email(), which the form has always used. */
export const EMAIL_PATTERN = /^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-\.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9\-]*\.)+[A-Z]{2,}$/i;

const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯';

/**
 * What people put between the digits of a number: spaces, dots, brackets and dashes (also the Unicode ones), plus the
 * invisible direction marks phones add to a number copied from WhatsApp or Contacts (U+200B-200F, U+202A-202E,
 * U+2060-2069, soft hyphen).
 */
const PHONE_FILLER = /[\s().\u00ad\u2010-\u2015\u2212\u200b-\u200f\u202a-\u202e\u2060-\u2069-]/g;

/** Bangla digits become 0-9, and everything in PHONE_FILLER is dropped. */
export function cleanPhone(value: string): string {
  return value.replace(/[০-৯]/g, (digit) => String(BANGLA_DIGITS.indexOf(digit))).replace(PHONE_FILLER, '');
}

/**
 * A Bangladeshi mobile number: 01XXXXXXXXX (013 to 019), optionally after +88, 88 or 0088 (also
 * written +880 1XXX...). The group is the number without its leading 0.
 */
export const BD_MOBILE = /^(?:(?:\+|00)?880?)?0?(1[3-9]\d{8})$/;

/** One format for the shop: +8801XXXXXXXXX (from a cleaned number that matches BD_MOBILE). */
export function toShopPhone(phone: string): string {
  return `+880${BD_MOBILE.exec(phone)?.[1] ?? phone}`;
}

/** One line: the name goes into the email's subject. */
export function oneLine(name: string): string {
  return name.replace(/\s+/g, ' ');
}

/**
 * The same checks as the zod schema, in the same order, with the same messages, for react-hook-form: required, then
 * maxLength (raw length, like zod's max before its transform), then validate. Name, email and message are checked
 * trimmed, as zod trims them first.
 */
export const contactRules = {
  name: {
    required: NAME_MESSAGE,
    validate: (value) => {
      const name = value.trim();
      if (name.length < NAME_MIN) return NAME_MESSAGE;
      return name.length <= NAME_MAX || NAME_TOO_LONG;
    },
  },
  email: {
    required: EMAIL_MESSAGE,
    validate: (value) => {
      const email = value.trim();
      return (EMAIL_PATTERN.test(email) && email.length <= EMAIL_MAX) || EMAIL_MESSAGE;
    },
  },
  phone: {
    required: PHONE_REQUIRED,
    maxLength: { value: PHONE_MAX, message: PHONE_MESSAGE },
    validate: (value) => BD_MOBILE.test(cleanPhone(value)) || PHONE_MESSAGE,
  },
  message: {
    required: MESSAGE_TOO_SHORT,
    validate: (value) => {
      const message = value.trim();
      if (message.length < MESSAGE_MIN) return MESSAGE_TOO_SHORT;
      return message.length <= MESSAGE_MAX || MESSAGE_TOO_LONG;
    },
  },
} satisfies { [Field in keyof ContactFields]: RegisterOptions<ContactFields, Field> };

/** The checked values as the shop gets them, the same as the zod schema's output: trimmed, phone as +8801XXXXXXXXX. */
export function normalizeContact({ name, email, phone, message }: ContactFields): ContactFields {
  return {
    name: oneLine(name.trim()),
    email: email.trim(),
    phone: toShopPhone(cleanPhone(phone)),
    message: message.trim(),
  };
}
