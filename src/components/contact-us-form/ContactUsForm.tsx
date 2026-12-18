'use client';

import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '../ui/textarea';
import Container from '../Container';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import socialLinks from '@/constants/socialLinks';
// Not contact-schema: its zod would come along to the browser. The server checks the same rules with zod again.
import { CONTACT_HONEYPOT, contactRules, normalizeContact, type ContactFields } from '@/lib/contact-rules';

const SEND_FAILED = 'Failed to send message. Please try again.';

export function ContactUsForm() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Until React has loaded, a tap on Submit would make the browser put the form's values in the address
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const honeypot = useRef<HTMLInputElement>(null);
  // Set when the message went out, so submit() knows to empty the form
  const sent = useRef(false);

  const form = useForm<ContactFields>({
    defaultValues: {
      name: '',
      email: '',
      message: '',
      phone: '',
    },
  });

  async function onSubmit(values: ContactFields) {
    setIsSubmitting(true);
    setIsSubmitted(false);
    setError(null);

    try {
      const response = await fetch('/api/send', {
        method: 'POST',
        body: JSON.stringify({ ...normalizeContact(values), [CONTACT_HONEYPOT]: honeypot.current?.value ?? '' }),
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        setError(response.status === 400 ? 'Please check your details and try again.' : SEND_FAILED);
        return;
      }

      setIsSubmitted(true);
      sent.current = true;
    } catch (err) {
      setError(SEND_FAILED);
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  }

  // A new attempt that fails the checks hides the last result
  function onInvalid() {
    setIsSubmitted(false);
    setError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    sent.current = false;
    await form.handleSubmit(onSubmit, onInvalid)(event);
    // Once sent, empty the form, so a second tap on Submit can't send the same message again. Only after handleSubmit
    // is done: it marks the form as submitted at its very end, and a reset before that would be undone.
    if (sent.current) form.reset();
  }

  return (
    <Container>
      <h1 id="contact-form" className="text-3xl font-bold mb-5 mt-20">
        Wanna Pre-Order?
      </h1>
      <p className="text-[20px] font-semibold mb-5 font-sans">
        Fill out this form and We will reach out to you with our newest Pre-Order Products
      </p>
      <Form {...form}>
        <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 mb-10 font-sans">
          <FormField
            control={form.control}
            name="name"
            rules={contactRules.name}
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input placeholder="your name" autoComplete="name" autoCapitalize="words" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="email"
            rules={contactRules.email}
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="example@gmail.com"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="phone"
            rules={contactRules.phone}
            render={({ field }) => (
              <FormItem>
                <FormLabel>Phone Number</FormLabel>
                <FormControl>
                  <Input type="tel" inputMode="tel" autoComplete="tel" placeholder="01XXX XXXXXX" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="message"
            rules={contactRules.message}
            render={({ field }) => (
              <FormItem>
                <FormLabel>Message</FormLabel>
                <FormControl>
                  <Textarea placeholder="your message" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {/* Honeypot: hidden from people and skipped by Tab. Bots that fill in every field get a fake success. The
              data- attributes keep password managers (1Password, LastPass, Bitwarden, Dashlane) from filling it in,
              which would drop a real customer's message. */}
          <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
            <label htmlFor="contact-website">Website</label>
            <input
              ref={honeypot}
              id="contact-website"
              name={CONTACT_HONEYPOT}
              type="text"
              tabIndex={-1}
              autoComplete="off"
              defaultValue=""
              data-1p-ignore=""
              data-lpignore="true"
              data-bwignore="true"
              data-form-type="other"
            />
          </div>
          {/* Always in the page, so screen readers announce the result when it appears */}
          <p role="alert" className={error ? 'text-lg font-semibold text-red-500 mb-5' : 'sr-only'}>
            {error && (
              <>
                {error} Or message us on{' '}
                <a
                  href={socialLinks.whatsApp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4 hover:text-red-400"
                >
                  WhatsApp
                </a>
                .
              </>
            )}
          </p>
          <p role="status" className={isSubmitted ? 'text-lg font-semibold text-green-500 mb-5' : 'sr-only'}>
            {isSubmitted && 'Thank you for your message. We will get back to you as soon as possible.'}
          </p>
          <Button
            className="text-center relative z-[1000] font-sans bg-[#8B34AA] flex gap-2 items-center text-[#fff] px-[30px] py-[20px] rounded-full leading-[85%] text-[20px] uppercase font-bold hover:bg-[#8B34AA]/80 mt-5 hover:text-[#fff] focus-visible:ring-2 focus-visible:ring-white"
            type="submit"
            disabled={!ready || isSubmitting}
          >
            {isSubmitting ? 'Sending...' : 'Submit'}
          </Button>
        </form>
      </Form>
    </Container>
  );
}
