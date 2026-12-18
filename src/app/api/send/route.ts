import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { render } from '@react-email/render';
import { ContactFormEmail } from '@/components/emails/ContactFormEmail';
import { CONTACT_HONEYPOT, contactSchema } from '@/lib/contact-schema';

const FROM = 'Fashion Pallet Website <onboarding@resend.dev>';
const TO = ['iftekharm802@gmail.com'];
// The form sends well under 2 KB; anything much bigger did not come from it
const MAX_BODY_LENGTH = 10_000;

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

/**
 * False when the browser says the request comes from another site. Same check as Next.js does for
 * Server Actions: the Origin header's host must be the host the request was sent to. Browsers send
 * Origin on every cross-site POST, so a request without one did not come from another site's page.
 */
function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (origin === null) return true;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false; // 'null' (sandboxed frames) or not a URL
  }
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  return originHost === forwardedHost || originHost === request.headers.get('host');
}

/** True when the hidden honeypot field has a value: only bots fill it in. */
function honeypotFilled(body: unknown): boolean {
  if (typeof body !== 'object' || body === null) return false;
  const value = (body as Record<string, unknown>)[CONTACT_HONEYPOT];
  return value !== undefined && value !== null && value !== '';
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail('Forbidden', 403);
  // Only JSON: other sites' pages can't send JSON here without the browser asking this site first
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return fail('Send JSON', 415);
  }

  if (Number(request.headers.get('content-length')) > MAX_BODY_LENGTH) return fail('Too long', 413);
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_LENGTH) return fail('Too long', 413);
    body = JSON.parse(text);
  } catch {
    return fail('Invalid form data', 400);
  }

  // Looks like success to the bot, but nothing is sent
  if (honeypotFilled(body)) {
    console.warn('/api/send: honeypot field filled in, message not sent');
    return NextResponse.json({ ok: true });
  }

  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) return fail('Invalid form data', 400);
  const { name, email, phone, message } = parsed.data;

  try {
    // Created per request, so a missing key is a logged 500 here instead of a crash when the module loads
    const resend = new Resend(process.env.RESEND_API_KEY);
    const emailElement = ContactFormEmail({ name, email, phone, message });
    // resend.emails.send() does not throw when Resend refuses the email: it returns the error
    const { data, error } = await resend.emails.send({
      from: FROM,
      to: TO,
      // Replying to the email answers the customer
      replyTo: email,
      subject: `New Contact Form Submission from ${name}`,
      html: await render(emailElement),
      text: await render(emailElement, { plainText: true, htmlToTextOptions: { preserveNewlines: true } }),
    });
    if (error) {
      console.error('/api/send: Resend did not send the email', error);
      return fail('Email could not be sent', 502);
    }
    console.info('/api/send: email sent', data?.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('/api/send failed', err);
    return fail('Email could not be sent', 500);
  }
}
