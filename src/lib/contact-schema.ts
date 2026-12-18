import { z } from 'zod';
import {
  BD_MOBILE,
  CONTACT_HONEYPOT,
  EMAIL_MAX,
  EMAIL_MESSAGE,
  EMAIL_PATTERN,
  MESSAGE_MAX,
  MESSAGE_MIN,
  MESSAGE_TOO_LONG,
  MESSAGE_TOO_SHORT,
  NAME_MAX,
  NAME_MESSAGE,
  NAME_MIN,
  NAME_TOO_LONG,
  PHONE_MAX,
  PHONE_MESSAGE,
  PHONE_REQUIRED,
  cleanPhone,
  oneLine,
  toShopPhone,
} from './contact-rules';

/*
 * The contact form's rules for /api/send, on the server. They are built from contact-rules.ts, whose limits, patterns
 * and messages the form checks in the browser (without zod), so the server accepts exactly what the form allows.
 */

export { CONTACT_HONEYPOT };

export const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(NAME_MIN, NAME_MESSAGE)
    .max(NAME_MAX, NAME_TOO_LONG)
    // One line: the name goes into the email's subject
    .transform(oneLine),
  // EMAIL_PATTERN is z.string().email()'s own pattern, shared with the form so the two can't drift apart
  email: z.string().trim().regex(EMAIL_PATTERN, EMAIL_MESSAGE).max(EMAIL_MAX, EMAIL_MESSAGE),
  phone: z
    .string()
    .min(1, PHONE_REQUIRED)
    .max(PHONE_MAX, PHONE_MESSAGE)
    .transform(cleanPhone)
    .pipe(z.string().regex(BD_MOBILE, PHONE_MESSAGE))
    // One format for the shop: +8801XXXXXXXXX
    .transform(toShopPhone),
  message: z.string().trim().min(MESSAGE_MIN, MESSAGE_TOO_SHORT).max(MESSAGE_MAX, MESSAGE_TOO_LONG),
});

/** The form's values after checking: trimmed, with the phone number as +8801XXXXXXXXX. */
export type ContactFormValues = z.output<typeof contactSchema>;
