'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { BD_MOBILE, cleanPhone, oneLine, toShopPhone } from '@/lib/contact-rules';
import { DELIVERY_AREAS, type OrderDetails } from '../products/shop';

export type OrderFields = { name: string; phone: string; address: string; note: string; area: string };

export const EMPTY_ORDER: OrderFields = { name: '', phone: '', address: '', note: '', area: '' };

const STORAGE_KEY = 'fp-order-v1';

/**
 * What the customer typed, kept in this tab only (sessionStorage), so it is still there when they close the drawer
 * or come Back from WhatsApp. It never goes to the site's server: the order is sent from the customer's WhatsApp.
 */
export function useOrderFields() {
  const [fields, setFields] = useState(EMPTY_ORDER);
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) ?? 'null');
      if (!saved || typeof saved !== 'object') return;
      const text = (key: keyof OrderFields) => {
        const value = (saved as Record<string, unknown>)[key];
        return typeof value === 'string' ? value : '';
      };
      setFields({
        name: text('name'),
        phone: text('phone'),
        address: text('address'),
        note: text('note'),
        area: text('area'),
      });
    } catch {
      // Storage is blocked or broken: the form starts empty.
    }
  }, []);
  const update = (change: Partial<OrderFields>) => {
    const next = { ...fields, ...change };
    setFields(next);
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage is full or blocked: the form still works.
    }
  };
  return [fields, update] as const;
}

export const deliveryArea = (fields: OrderFields) => DELIVERY_AREAS.find((area) => area.id === fields.area);

type Errors = Partial<Record<keyof OrderFields, string>>;

function check(fields: OrderFields): Errors {
  const errors: Errors = {};
  if (oneLine(fields.name.trim()).length < 2) errors.name = 'আপনার নাম লিখুন';
  if (!BD_MOBILE.test(cleanPhone(fields.phone))) errors.phone = 'সঠিক মোবাইল নম্বর লিখুন, যেমন 01712345678';
  if (!deliveryArea(fields)) errors.area = 'ঢাকার ভিতরে নাকি বাইরে, বেছে নিন';
  if (fields.address.trim().length < 8) errors.address = 'পুরো ঠিকানা লিখুন: বাসা, রোড, এলাকা, জেলা';
  return errors;
}

const inputClass = (error?: string) =>
  `w-full rounded-lg border bg-white/10 px-3 py-2.5 text-base text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-400 ${
    error ? 'border-pink-300' : 'border-white/20'
  }`;

/** Who the order is for and where it goes. Its submit button is outside, in the drawer's footer (form={id}). */
export default function OrderForm({
  id,
  fields,
  onChange,
  onOrder,
}: {
  id: string;
  fields: OrderFields;
  onChange: (change: Partial<OrderFields>) => void;
  onOrder: (details: OrderDetails) => void;
}) {
  const ref = useRef<HTMLFormElement>(null);
  // Errors show after the first try, then go away as each field is put right.
  const [tried, setTried] = useState(false);
  const errors = tried ? check(fields) : {};

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    const wrong = Object.keys(check(fields))[0];
    const area = deliveryArea(fields);
    if (wrong || !area) {
      // The first field to put right, in the form's order
      const field = ref.current?.querySelector<HTMLElement>(`[data-field="${wrong}"]`);
      field?.focus({ preventScroll: true });
      field?.scrollIntoView({ block: 'center' });
      return;
    }
    onOrder({
      name: oneLine(fields.name.trim()),
      phone: toShopPhone(cleanPhone(fields.phone)).replace(/^\+88/, ''),
      address: oneLine(fields.address.trim()),
      note: oneLine(fields.note.trim()),
      area,
    });
  };

  const field = (name: keyof OrderFields, label: string, input: ReactNode) => (
    <div>
      <label htmlFor={`${id}-${name}`} className="mb-1 block text-sm font-medium text-gray-100">
        {label}
      </label>
      {input}
      <FieldError id={`${id}-${name}-error`} text={errors[name]} />
    </div>
  );
  const props = (name: Exclude<keyof OrderFields, 'area'>) => ({
    id: `${id}-${name}`,
    'data-field': name,
    value: fields[name],
    onChange: (event: { target: { value: string } }) => onChange({ [name]: event.target.value }),
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${id}-${name}-error` : undefined,
    className: inputClass(errors[name]),
  });

  return (
    <form
      ref={ref}
      id={id}
      lang="bn"
      noValidate
      onSubmit={handleSubmit}
      className="space-y-3 border-t border-white/10 pt-4"
    >
      <h3 className="text-base font-semibold text-white">কোথায় পাঠাবো?</h3>
      {field('name', 'নাম', <input type="text" autoComplete="name" maxLength={60} {...props('name')} />)}
      {field(
        'phone',
        'মোবাইল নম্বর',
        <input
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={30}
          placeholder="01XXXXXXXXX"
          {...props('phone')}
        />,
      )}
      <div role="group" aria-labelledby={`${id}-area`}>
        <p id={`${id}-area`} className="mb-1 text-sm font-medium text-gray-100">
          ডেলিভারি কোথায়?
        </p>
        <div className="grid grid-cols-2 gap-2">
          {DELIVERY_AREAS.map((area, index) => (
            <button
              key={area.id}
              type="button"
              data-field={index === 0 ? 'area' : undefined}
              aria-pressed={fields.area === area.id}
              onClick={() => onChange({ area: area.id })}
              className={`min-h-12 rounded-lg border px-2 text-sm ${
                fields.area === area.id
                  ? 'border-white bg-white font-semibold text-gray-900'
                  : `bg-white/10 text-white ${errors.area ? 'border-pink-300' : 'border-white/20'}`
              }`}
            >
              {area.label} · ৳{area.charge}
            </button>
          ))}
        </div>
        <FieldError id={`${id}-area-error`} text={errors.area} />
      </div>
      {field(
        'address',
        'পুরো ঠিকানা',
        <textarea
          rows={2}
          autoComplete="street-address"
          maxLength={300}
          placeholder="বাসা, রোড, এলাকা, থানা, জেলা"
          {...props('address')}
        />,
      )}
      {field('note', 'কিছু বলার থাকলে (না লিখলেও হবে)', <input type="text" maxLength={200} {...props('note')} />)}
    </form>
  );
}

function FieldError({ id, text }: { id: string; text?: string }) {
  if (!text) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-sm font-medium text-pink-300">
      {text}
    </p>
  );
}
