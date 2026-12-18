'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import ImageUpload from './ImageUpload';
import MultipleImageUpload from './MultipleImageUpload';
import VariantsInput from './VariantsInput';
import { LOGGED_OUT, NO_CONNECTION, errorMessage, readJson } from './adminApi';

type Product = {
  id: string;
  name: string;
  description: string;
  variants: Record<string, string[]>;
  imglink: string;
  moreImages?: string[] | null;
  price: number;
  offerPrice?: number | null;
  quantity: number;
  type: string;
  deliveryTime: string;
  active: boolean;
  sortOrder?: number;
};

type Props = {
  productId?: string;
};

type FormDataState = {
  name: string;
  description: string;
  imglink: string;
  moreImages: string[];
  quantity: string;
  price: string;
  offerPrice: string;
  type: string;
  deliveryTime: string;
  active: boolean;
  sortOrder: string;
};

// Fields checked before saving, in the order they appear on the page.
const CHECKED_FIELDS = ['name', 'description', 'imglink', 'price', 'offerPrice', 'quantity', 'deliveryTime'] as const;
type CheckedField = (typeof CHECKED_FIELDS)[number];
type FieldErrors = Partial<Record<CheckedField, string>>;

const FIELD_IDS: Record<CheckedField, string> = {
  name: 'product-name',
  description: 'product-description',
  imglink: 'product-image',
  price: 'product-price',
  offerPrice: 'product-offer-price',
  quantity: 'product-quantity',
  deliveryTime: 'product-delivery-time',
};

// A number field the browser can't read (e.g. "1,200") still shows the text but reports an empty value: the offer
// would be saved as "no offer" without a word, and the price would get a puzzling "Enter a price above 0.".
const UNREADABLE_NUMBER: Partial<Record<CheckedField, string>> = {
  price: 'Please use digits only, like 699.',
  offerPrice: 'Please use digits only, like 599.',
  quantity: 'Please use digits only, like 20.',
};

const inputClass = (invalid?: boolean) =>
  `w-full px-4 py-2 bg-white/10 border ${
    invalid ? 'border-red-500' : 'border-white/20'
  } rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500`;

// The offer price as a number, or null for no offer (empty or 0).
function parseOffer(text: string) {
  if (!text.trim()) return null;
  const offer = Number(text);
  return offer === 0 ? null : offer;
}

/** The checks the server makes too, so the owner sees what to fix next to the field before anything is sent. */
function checkForm(form: FormDataState): FieldErrors {
  const errors: FieldErrors = {};
  if (!form.name.trim()) errors.name = 'Please enter a product name.';
  if (!form.description.trim()) errors.description = 'Please enter a description.';
  if (!form.imglink.trim()) errors.imglink = 'Please add a main image.';

  const price = Number(form.price);
  const priceOk = form.price.trim() !== '' && Number.isFinite(price) && price > 0;
  if (!priceOk) errors.price = 'Enter a price above 0.';

  const offer = parseOffer(form.offerPrice);
  if (offer !== null && (!Number.isFinite(offer) || offer < 0 || (priceOk && offer >= price))) {
    errors.offerPrice = 'Must be above 0 and less than the price, or empty.';
  }

  const quantity = Number(form.quantity);
  if (form.quantity.trim() === '' || !Number.isInteger(quantity) || quantity < 0) {
    errors.quantity = 'Enter a whole number, 0 or more.';
  }

  if (!form.deliveryTime.trim()) errors.deliveryTime = 'Please enter the delivery time.';
  return errors;
}

// Removes the photo the owner tapped: the one at `index`, or the same URL if the list changed in between.
function withoutImage(list: string[], url: string, index: number) {
  const at = list[index] === url ? index : list.indexOf(url);
  return at === -1 ? list : [...list.slice(0, at), ...list.slice(at + 1)];
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 text-sm text-red-400">
      {message}
    </p>
  );
}

export default function ProductForm({ productId }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(!!productId);
  const [loadError, setLoadError] = useState<{ message: string; canRetry: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [loggedOut, setLoggedOut] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [mainUploading, setMainUploading] = useState(false);
  const [moreUploading, setMoreUploading] = useState(false);
  const [formData, setFormData] = useState<FormDataState>({
    name: '',
    description: '',
    imglink: '',
    moreImages: [] as string[],
    quantity: '',
    price: '',
    offerPrice: '',
    type: 'stock',
    deliveryTime: '',
    active: true,
    sortOrder: '0',
  });
  const [variants, setVariants] = useState<Record<string, string[]>>({});
  // Set from the first tap on Save until the save fails, so a second tap can't save the product twice.
  const submitting = useRef(false);
  const uploading = mainUploading || moreUploading;

  const loadProduct = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    setLoadError(null);
    try {
      const response = await fetch(`/api/admin/products/${productId}`);
      const reply = await readJson(response);

      if (response.ok && reply?.success === true && reply.data) {
        const product = reply.data as Product;
        setFormData({
          name: product.name ?? '',
          description: product.description ?? '',
          imglink: product.imglink ?? '',
          moreImages: Array.isArray(product.moreImages) ? product.moreImages : [],
          quantity: String(product.quantity ?? ''),
          price: String(product.price ?? ''),
          offerPrice: product.offerPrice != null ? String(product.offerPrice) : '',
          type: product.type || 'stock',
          deliveryTime: product.deliveryTime ?? '',
          active: product.active !== false,
          sortOrder: String(product.sortOrder ?? 0),
        });

        // Ensure variants are in the correct format
        const processedVariants: Record<string, string[]> = {};
        if (product.variants && typeof product.variants === 'object') {
          Object.entries(product.variants).forEach(([key, values]) => {
            processedVariants[key] = Array.isArray(values) ? values : [values as string];
          });
        }
        setVariants(processedVariants);
      } else if (response.status === 401) {
        // Keep showing "Loading" while the login page opens.
        router.push('/admin/login');
        return;
      } else if (response.status === 404) {
        setLoadError({ message: 'This product was not found. It may have been deleted.', canRetry: false });
      } else {
        setLoadError({
          message: errorMessage(reply, 'Could not load this product. Please try again.'),
          canRetry: true,
        });
      }
    } catch {
      setLoadError({ message: NO_CONNECTION, canRetry: true });
    }
    setLoading(false);
  }, [productId, router]);

  useEffect(() => {
    void loadProduct();
  }, [loadProduct]);

  // Every change is applied to the latest form state: uploads finish later, and must not undo what was
  // typed in the meantime.
  const setField = <K extends keyof FormDataState>(key: K, value: FormDataState[K]) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key as CheckedField];
      return next;
    });
  };

  const addMoreImages = (urls: string[]) =>
    setFormData((prev) => ({ ...prev, moreImages: [...prev.moreImages, ...urls] }));

  const removeMoreImage = (url: string, index: number) =>
    setFormData((prev) => ({ ...prev, moreImages: withoutImage(prev.moreImages, url, index) }));

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting.current) return;
    setError('');
    setLoggedOut(false);

    if (uploading) {
      setError('Please wait until the photos finish uploading.');
      return;
    }

    const errors = checkForm(formData);
    for (const [field, message] of Object.entries(UNREADABLE_NUMBER) as [CheckedField, string][]) {
      const input = document.getElementById(FIELD_IDS[field]);
      if (input instanceof HTMLInputElement && input.validity.badInput) errors[field] = message;
    }
    setFieldErrors(errors);
    const firstProblem = CHECKED_FIELDS.find((field) => errors[field]);
    if (firstProblem) {
      document.getElementById(FIELD_IDS[firstProblem])?.focus();
      return;
    }

    submitting.current = true;
    setSaving(true);

    try {
      const url = productId ? `/api/admin/products/${productId}` : '/api/admin/products';
      const method = productId ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          name: formData.name.trim(),
          description: formData.description.trim(),
          imglink: formData.imglink.trim(),
          deliveryTime: formData.deliveryTime.trim(),
          variants,
          quantity: Number(formData.quantity),
          price: Number(formData.price),
          offerPrice: parseOffer(formData.offerPrice),
          moreImages: formData.moreImages.length > 0 ? formData.moreImages : null,
          sortOrder: parseInt(formData.sortOrder) || 0,
        }),
      });

      const reply = await readJson(response);

      if (response.ok && reply?.success === true) {
        // The button stays disabled until the products page opens, so the product can't be saved twice.
        setSaved(true);
        router.push('/admin/products');
        router.refresh();
        return;
      }

      if (response.status === 401) {
        setLoggedOut(true);
        setError(LOGGED_OUT);
      } else if (response.status === 404) {
        setError('This product no longer exists. It may have been deleted.');
      } else {
        setError(errorMessage(reply, 'Could not save the product. Please try again.'));
      }
    } catch {
      setError(NO_CONNECTION);
    }

    submitting.current = false;
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="bg-white/10 backdrop-blur-md rounded-xl p-8 border border-white/20 text-center text-white">
        Loading product...
      </div>
    );
  }

  if (loadError) {
    return (
      <div
        role="alert"
        className="bg-red-500/20 border border-red-500 rounded-xl p-6 sm:p-8 text-center text-red-200 max-w-4xl w-full"
      >
        <p>{loadError.message}</p>
        <div className="mt-4 flex flex-col sm:flex-row justify-center gap-3">
          {loadError.canRetry && (
            <button
              type="button"
              onClick={() => void loadProduct()}
              className="px-6 py-3 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold rounded-lg transition-colors"
            >
              Try again
            </button>
          )}
          <Link
            href="/admin/products"
            className="px-6 py-3 bg-gray-600 hover:bg-gray-700 text-white font-semibold rounded-lg transition-colors"
          >
            Back to products
          </Link>
        </div>
      </div>
    );
  }

  const hasFieldErrors = Object.keys(fieldErrors).length > 0;
  const errorProps = (field: CheckedField) =>
    fieldErrors[field] ? { 'aria-invalid': true as const, 'aria-describedby': `${FIELD_IDS[field]}-error` } : {};

  return (
    <div className="bg-white/10 backdrop-blur-md rounded-xl p-4 sm:p-6 border border-white/20 max-w-4xl w-full">
      {/* noValidate: the form shows its own messages next to the fields (see checkForm). */}
      <form onSubmit={handleSubmit} noValidate className="space-y-4 sm:space-y-6">
        {/* Basic Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor={FIELD_IDS.name} className="block text-sm font-medium text-gray-300 mb-2">
              Product Name *
            </label>
            <input
              id={FIELD_IDS.name}
              type="text"
              value={formData.name}
              onChange={(e) => setField('name', e.target.value)}
              required
              maxLength={200}
              {...errorProps('name')}
              className={inputClass(!!fieldErrors.name)}
            />
            <FieldError id={`${FIELD_IDS.name}-error`} message={fieldErrors.name} />
          </div>

          <div>
            <label htmlFor="product-type" className="block text-sm font-medium text-gray-300 mb-2">
              Type *
            </label>
            <select
              id="product-type"
              value={formData.type}
              onChange={(e) => setField('type', e.target.value)}
              required
              className="w-full px-4 py-2 bg-gray-600 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="pre-order">Pre-Order</option>
              <option value="stock">Stock</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor={FIELD_IDS.description} className="block text-sm font-medium text-gray-300 mb-2">
            Description *
          </label>
          <textarea
            id={FIELD_IDS.description}
            value={formData.description}
            onChange={(e) => setField('description', e.target.value)}
            required
            maxLength={10000}
            rows={4}
            {...errorProps('description')}
            className={inputClass(!!fieldErrors.description)}
          />
          <FieldError id={`${FIELD_IDS.description}-error`} message={fieldErrors.description} />
        </div>

        {/* Images. Locked while saving: removing a new photo deletes it from storage at once, and the save on its
            way still lists it, so the product would get a dead link. */}
        <fieldset disabled={saving} className="m-0 min-w-0 space-y-4 border-0 p-0">
          <ImageUpload
            value={formData.imglink}
            onChange={(url) => setField('imglink', url)}
            onUploadingChange={setMainUploading}
            label="Main Image"
            required
            inputId={FIELD_IDS.imglink}
            fieldError={fieldErrors.imglink}
          />

          <MultipleImageUpload
            value={formData.moreImages}
            onAdd={addMoreImages}
            onRemove={removeMoreImage}
            onUploadingChange={setMoreUploading}
            label="Additional Images"
          />
        </fieldset>

        {/* Pricing & Quantity / Status / Sort */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div>
            <label htmlFor={FIELD_IDS.price} className="block text-sm font-medium text-gray-300 mb-2">
              Price *
            </label>
            <input
              id={FIELD_IDS.price}
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={formData.price}
              onChange={(e) => setField('price', e.target.value)}
              required
              {...errorProps('price')}
              className={inputClass(!!fieldErrors.price)}
            />
            <FieldError id={`${FIELD_IDS.price}-error`} message={fieldErrors.price} />
          </div>

          <div>
            <label htmlFor={FIELD_IDS.offerPrice} className="block text-sm font-medium text-gray-300 mb-2">
              Offer Price
            </label>
            <input
              id={FIELD_IDS.offerPrice}
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={formData.offerPrice}
              onChange={(e) => setField('offerPrice', e.target.value)}
              {...errorProps('offerPrice')}
              className={inputClass(!!fieldErrors.offerPrice)}
            />
            <FieldError id={`${FIELD_IDS.offerPrice}-error`} message={fieldErrors.offerPrice} />
          </div>

          <div>
            <label htmlFor={FIELD_IDS.quantity} className="block text-sm font-medium text-gray-300 mb-2">
              Quantity *
            </label>
            <input
              id={FIELD_IDS.quantity}
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={formData.quantity}
              onChange={(e) => setField('quantity', e.target.value)}
              required
              {...errorProps('quantity')}
              className={inputClass(!!fieldErrors.quantity)}
            />
            <FieldError id={`${FIELD_IDS.quantity}-error`} message={fieldErrors.quantity} />
          </div>

          <div>
            <label htmlFor="product-sort-order" className="block text-sm font-medium text-gray-300 mb-2">
              Sort Order
            </label>
            <input
              id="product-sort-order"
              type="number"
              value={formData.sortOrder}
              onChange={(e) => setField('sortOrder', e.target.value)}
              className={inputClass()}
            />
            <p className="mt-1 text-[11px] text-gray-400">Lower shows first (0 is default)</p>
          </div>

          <div className="flex items-center md:items-start gap-3 pt-2 md:pt-0">
            <div className="flex items-center">
              <input
                id="active"
                type="checkbox"
                checked={formData.active}
                onChange={(e) => setField('active', e.target.checked)}
                className="h-4 w-4 text-purple-500 border-white/30 bg-white/10 rounded focus:ring-purple-500"
              />
              <label htmlFor="active" className="ml-2 text-sm font-medium text-gray-300">
                Active
              </label>
            </div>
          </div>
        </div>

        <div>
          <label htmlFor={FIELD_IDS.deliveryTime} className="block text-sm font-medium text-gray-300 mb-2">
            Delivery Time *
          </label>
          <input
            id={FIELD_IDS.deliveryTime}
            type="text"
            value={formData.deliveryTime}
            onChange={(e) => setField('deliveryTime', e.target.value)}
            required
            maxLength={200}
            placeholder="e.g., 3-5 days, 2-3 weeks"
            {...errorProps('deliveryTime')}
            className={inputClass(!!fieldErrors.deliveryTime)}
          />
          <FieldError id={`${FIELD_IDS.deliveryTime}-error`} message={fieldErrors.deliveryTime} />
        </div>

        {/* Variants */}
        <VariantsInput value={variants} onChange={setVariants} />

        {(error || hasFieldErrors) && (
          <div role="alert" className="bg-red-500/20 border border-red-500 text-red-200 px-4 py-3 rounded-lg text-sm">
            {error && loggedOut ? (
              // The login page opens in a new tab, so nothing typed here is lost.
              <>
                You are logged out.{' '}
                <Link href="/admin/login" target="_blank" className="font-semibold underline underline-offset-4">
                  Log in (opens a new tab)
                </Link>
                , then tap {productId ? 'Update' : 'Create'} Product again.
              </>
            ) : (
              error || 'Please fix the marked fields above.'
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 pt-4">
          <button
            type="submit"
            disabled={saving || uploading}
            className="w-full sm:w-auto px-6 sm:px-8 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white font-semibold rounded-lg hover:from-purple-700 hover:to-pink-700 transition-all disabled:opacity-50 text-sm sm:text-base"
          >
            {saved
              ? 'Saved'
              : saving
                ? 'Saving...'
                : uploading
                  ? 'Uploading photos...'
                  : productId
                    ? 'Update Product'
                    : 'Create Product'}
          </button>
          <Link
            href="/admin/products"
            className="w-full sm:w-auto px-6 sm:px-8 py-3 bg-gray-600 hover:bg-gray-700 text-white font-semibold rounded-lg transition-colors text-center text-sm sm:text-base"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
