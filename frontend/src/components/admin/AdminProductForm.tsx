import { FormEvent, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Image as ImageIcon, ShoppingBag } from 'lucide-react';
import type { AdminProductRequest } from '../../types/admin';
import type { Category, Product } from '../../types/product';

interface AdminProductFormProps {
  initialProduct?: Product | null;
  categories: Category[];
  onSubmit: (payload: AdminProductRequest) => Promise<void>;
  cancelTo: string;
  submitLabel: string;
  submitting: boolean;
  serverError: string | null;
  serverFieldErrors?: Partial<Record<keyof AdminProductRequest, string>>;
}

type ProductFieldErrors = Partial<Record<keyof AdminProductRequest, string>>;

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PRICE_REGEX = /^\d+(?:\.\d{1,2})?$/;
const STOCK_REGEX = /^\d+$/;
const HTTP_URL_REGEX = /^https?:\/\/.+/;

interface FormValues {
  name: string;
  slug: string;
  sku: string;
  categoryId: string;
  description: string;
  price: string;
  stockQuantity: string;
  imageUrl: string;
  active: boolean;
}

function validateFormValues(values: FormValues): ProductFieldErrors {
  const errors: ProductFieldErrors = {};

  const name = values.name.trim();
  if (!name) {
    errors.name = 'Product name is required.';
  } else if (name.length < 2 || name.length > 200) {
    errors.name = 'Product name must be between 2 and 200 characters.';
  }

  const slug = values.slug.trim();
  if (slug.length > 220) {
    errors.slug = 'Product slug must not exceed 220 characters.';
  } else if (slug && !SLUG_REGEX.test(slug)) {
    errors.slug = 'Slug must contain only lowercase letters, numbers, and hyphens.';
  }

  const sku = values.sku.trim();
  if (!sku) {
    errors.sku = 'SKU is required.';
  } else if (sku.length < 2 || sku.length > 64) {
    errors.sku = 'SKU must be between 2 and 64 characters.';
  }

  const categoryNum = Number(values.categoryId);
  if (!values.categoryId || !Number.isInteger(categoryNum) || categoryNum <= 0) {
    errors.categoryId = 'Please select a category.';
  }

  const priceStr = values.price.trim();
  const priceNum = Number(priceStr);
  if (!priceStr) {
    errors.price = 'Price is required.';
  } else if (!PRICE_REGEX.test(priceStr) || Number.isNaN(priceNum) || priceNum < 0.01) {
    errors.price = 'Enter a valid INR price greater than ₹0.00 (up to 2 decimal places).';
  }

  const stockStr = values.stockQuantity.trim();
  const stockNum = Number(stockStr);
  if (stockStr === '') {
    errors.stockQuantity = 'Stock quantity is required.';
  } else if (!STOCK_REGEX.test(stockStr) || Number.isNaN(stockNum) || stockNum < 0) {
    errors.stockQuantity = 'Stock quantity must be a whole number (0 or greater).';
  }

  const desc = values.description.trim();
  if (!desc) {
    errors.description = 'Description is required.';
  } else if (desc.length > 5000) {
    errors.description = 'Description must not exceed 5000 characters.';
  }

  const img = values.imageUrl.trim();
  if (img.length > 1000) {
    errors.imageUrl = 'Image URL must not exceed 1000 characters.';
  } else if (img && !HTTP_URL_REGEX.test(img)) {
    errors.imageUrl = 'Image URL must start with http:// or https://.';
  }

  return errors;
}

/**
 * Reusable create/edit product form aligned with backend ProductRequest validation + live preview.
 */
export function AdminProductForm({
  initialProduct,
  categories,
  onSubmit,
  cancelTo,
  submitLabel,
  submitting,
  serverError,
  serverFieldErrors,
}: AdminProductFormProps) {
  const [values, setValues] = useState<FormValues>(() => ({
    name: initialProduct?.name ?? '',
    slug: initialProduct?.slug ?? '',
    sku: initialProduct?.sku ?? '',
    categoryId: initialProduct?.category ? String(initialProduct.category.id) : '',
    description: initialProduct?.description ?? '',
    price: initialProduct ? String(initialProduct.price) : '',
    stockQuantity: initialProduct ? String(initialProduct.stockQuantity) : '0',
    imageUrl: initialProduct?.imageUrl ?? '',
    active: initialProduct?.active ?? true,
  }));

  const [fieldErrors, setFieldErrors] = useState<ProductFieldErrors>({});
  const [previewFailed, setPreviewFailed] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const slugRef = useRef<HTMLInputElement>(null);
  const skuRef = useRef<HTMLInputElement>(null);
  const categoryRef = useRef<HTMLSelectElement>(null);
  const priceRef = useRef<HTMLInputElement>(null);
  const stockRef = useRef<HTMLInputElement>(null);
  const descRef = useRef<HTMLTextAreaElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);

  const formId = useId();

  useEffect(() => {
    setValues({
      name: initialProduct?.name ?? '',
      slug: initialProduct?.slug ?? '',
      sku: initialProduct?.sku ?? '',
      categoryId: initialProduct?.category ? String(initialProduct.category.id) : '',
      description: initialProduct?.description ?? '',
      price: initialProduct ? String(initialProduct.price) : '',
      stockQuantity: initialProduct ? String(initialProduct.stockQuantity) : '0',
      imageUrl: initialProduct?.imageUrl ?? '',
      active: initialProduct?.active ?? true,
    });
    setFieldErrors({});
    setPreviewFailed(false);
  }, [initialProduct]);

  const mergedErrors: ProductFieldErrors = { ...serverFieldErrors, ...fieldErrors };

  const setField = <K extends keyof FormValues>(key: K, nextValue: FormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: nextValue }));
    if (key in fieldErrors) {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
    if (key === 'imageUrl') {
      setPreviewFailed(false);
    }
  };

  const handleBlur = (key: keyof ProductFieldErrors, touched: boolean) => {
    if (!touched) return;
    const validation = validateFormValues(values);
    setFieldErrors((prev) => ({ ...prev, [key]: validation[key] }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const validation = validateFormValues(values);
    if (Object.values(validation).some(Boolean)) {
      setFieldErrors(validation);
      if (validation.name) nameRef.current?.focus();
      else if (validation.slug) slugRef.current?.focus();
      else if (validation.sku) skuRef.current?.focus();
      else if (validation.categoryId) categoryRef.current?.focus();
      else if (validation.price) priceRef.current?.focus();
      else if (validation.stockQuantity) stockRef.current?.focus();
      else if (validation.description) descRef.current?.focus();
      else if (validation.imageUrl) imageRef.current?.focus();
      return;
    }

    setFieldErrors({});

    const payload: AdminProductRequest = {
      name: values.name.trim(),
      slug: values.slug.trim(),
      sku: values.sku.trim(),
      categoryId: Number(values.categoryId),
      description: values.description.trim(),
      price: Number(values.price.trim()),
      stockQuantity: Number(values.stockQuantity.trim()),
      imageUrl: values.imageUrl.trim(),
      active: values.active,
    };

    await onSubmit(payload);
  };

  const inputClass =
    'w-full min-h-[48px] rounded-xl border border-forest/20 bg-linen px-4 py-2.5 text-base sm:text-sm text-forest placeholder:text-forest/45 focus:border-forest focus:outline-none';

  const trimmedImageUrl = values.imageUrl.trim();
  const canPreviewImage = Boolean(trimmedImageUrl && HTTP_URL_REGEX.test(trimmedImageUrl) && !previewFailed);

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      noValidate
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
    >
      {/* Left: Structured Product Details Form */}
      <div className="lg:col-span-8 rounded-2xl border border-forest/15 bg-sand/35 p-6 sm:p-8 space-y-5">
        {serverError && (
          <div
            role="alert"
            className="rounded-xl border border-terracotta/50 bg-terracotta/15 px-4 py-3 flex items-start gap-2.5 text-sm text-forest"
          >
            <AlertCircle className="h-4 w-4 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-name`} className="block mm-eyebrow mb-1.5">
              Product name <span aria-hidden="true">*</span>
            </label>
            <input
              ref={nameRef}
              id={`${formId}-name`}
              name="name"
              type="text"
              required
              value={values.name}
              onChange={(e) => setField('name', e.target.value)}
              onBlur={() => handleBlur('name', Boolean(values.name.trim()))}
              aria-invalid={mergedErrors.name ? 'true' : undefined}
              aria-describedby={mergedErrors.name ? `${formId}-name-err` : undefined}
              placeholder="Handwoven Table Runner"
              className={inputClass}
            />
            {mergedErrors.name && (
              <p
                id={`${formId}-name-err`}
                role="alert"
                className="mt-1 text-xs font-medium text-terracotta"
              >
                {mergedErrors.name}
              </p>
            )}
          </div>

          <div>
            <label htmlFor={`${formId}-sku`} className="block mm-eyebrow mb-1.5">
              SKU <span aria-hidden="true">*</span>
            </label>
            <input
              ref={skuRef}
              id={`${formId}-sku`}
              name="sku"
              type="text"
              required
              autoCorrect="off"
              spellCheck={false}
              value={values.sku}
              onChange={(e) => setField('sku', e.target.value)}
              onBlur={() => handleBlur('sku', Boolean(values.sku.trim()))}
              aria-invalid={mergedErrors.sku ? 'true' : undefined}
              aria-describedby={mergedErrors.sku ? `${formId}-sku-err` : undefined}
              placeholder="HOM-4001"
              className={inputClass}
            />
            {mergedErrors.sku && (
              <p
                id={`${formId}-sku-err`}
                role="alert"
                className="mt-1 text-xs font-medium text-terracotta"
              >
                {mergedErrors.sku}
              </p>
            )}
          </div>

          <div>
            <label htmlFor={`${formId}-slug`} className="block mm-eyebrow mb-1.5">
              URL slug (optional)
            </label>
            <input
              ref={slugRef}
              id={`${formId}-slug`}
              name="slug"
              type="text"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={values.slug}
              onChange={(e) => setField('slug', e.target.value)}
              onBlur={() => handleBlur('slug', Boolean(values.slug.trim()))}
              aria-invalid={mergedErrors.slug ? 'true' : undefined}
              aria-describedby={
                mergedErrors.slug ? `${formId}-slug-help ${formId}-slug-err` : `${formId}-slug-help`
              }
              placeholder="Auto-generated if left blank"
              className={inputClass}
            />
            <p id={`${formId}-slug-help`} className="mt-1 text-xs text-forest/65">
              Lowercase letters, numbers, and hyphens only.
            </p>
            {mergedErrors.slug && (
              <p
                id={`${formId}-slug-err`}
                role="alert"
                className="mt-1 text-xs font-medium text-terracotta"
              >
                {mergedErrors.slug}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor={`${formId}-category`} className="block mm-eyebrow mb-1.5">
              Category <span aria-hidden="true">*</span>
            </label>
            <select
              ref={categoryRef}
              id={`${formId}-category`}
              name="categoryId"
              required
              value={values.categoryId}
              onChange={(e) => setField('categoryId', e.target.value)}
              onBlur={() => handleBlur('categoryId', values.categoryId !== '')}
              aria-invalid={mergedErrors.categoryId ? 'true' : undefined}
              aria-describedby={mergedErrors.categoryId ? `${formId}-category-err` : undefined}
              className={inputClass}
            >
              <option value="">Select category…</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            {mergedErrors.categoryId && (
              <p
                id={`${formId}-category-err`}
                role="alert"
                className="mt-1 text-xs font-medium text-terracotta"
              >
                {mergedErrors.categoryId}
              </p>
            )}
          </div>

          <div>
            <label htmlFor={`${formId}-price`} className="block mm-eyebrow mb-1.5">
              Price (INR) <span aria-hidden="true">*</span>
            </label>
            <input
              ref={priceRef}
              id={`${formId}-price`}
              name="price"
              type="text"
              inputMode="decimal"
              required
              value={values.price}
              onChange={(e) => setField('price', e.target.value)}
              onBlur={() => handleBlur('price', Boolean(values.price.trim()))}
              aria-invalid={mergedErrors.price ? 'true' : undefined}
              aria-describedby={mergedErrors.price ? `${formId}-price-err` : undefined}
              placeholder="1299.00"
              className={inputClass}
            />
            {mergedErrors.price && (
              <p
                id={`${formId}-price-err`}
                role="alert"
                className="mt-1 text-xs font-medium text-terracotta"
              >
                {mergedErrors.price}
              </p>
            )}
          </div>

          <div>
            <label htmlFor={`${formId}-stock`} className="block mm-eyebrow mb-1.5">
              Stock quantity <span aria-hidden="true">*</span>
            </label>
            <input
              ref={stockRef}
              id={`${formId}-stock`}
              name="stockQuantity"
              type="text"
              inputMode="numeric"
              required
              value={values.stockQuantity}
              onChange={(e) => setField('stockQuantity', e.target.value)}
              onBlur={() => handleBlur('stockQuantity', values.stockQuantity !== '')}
              aria-invalid={mergedErrors.stockQuantity ? 'true' : undefined}
              aria-describedby={mergedErrors.stockQuantity ? `${formId}-stock-err` : undefined}
              placeholder="25"
              className={inputClass}
            />
            {mergedErrors.stockQuantity && (
              <p
                id={`${formId}-stock-err`}
                role="alert"
                className="mt-1 text-xs font-medium text-terracotta"
              >
                {mergedErrors.stockQuantity}
              </p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor={`${formId}-description`} className="block mm-eyebrow mb-1.5">
            Description <span aria-hidden="true">*</span>
          </label>
          <textarea
            ref={descRef}
            id={`${formId}-description`}
            name="description"
            rows={4}
            required
            maxLength={5000}
            value={values.description}
            onChange={(e) => setField('description', e.target.value)}
            onBlur={() => handleBlur('description', Boolean(values.description.trim()))}
            aria-invalid={mergedErrors.description ? 'true' : undefined}
            aria-describedby={mergedErrors.description ? `${formId}-description-err` : undefined}
            placeholder="Describe materials, dimensions, care notes, and everyday utility."
            className="w-full rounded-xl border border-forest/20 bg-linen px-4 py-3 text-base sm:text-sm text-forest placeholder:text-forest/45 focus:border-forest focus:outline-none"
          />
          {mergedErrors.description && (
            <p
              id={`${formId}-description-err`}
              role="alert"
              className="mt-1 text-xs font-medium text-terracotta"
            >
              {mergedErrors.description}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={`${formId}-imageUrl`} className="block mm-eyebrow mb-1.5">
            Image URL (optional)
          </label>
          <input
            ref={imageRef}
            id={`${formId}-imageUrl`}
            name="imageUrl"
            type="url"
            autoCorrect="off"
            spellCheck={false}
            value={values.imageUrl}
            onChange={(e) => setField('imageUrl', e.target.value)}
            onBlur={() => handleBlur('imageUrl', Boolean(values.imageUrl.trim()))}
            aria-invalid={mergedErrors.imageUrl ? 'true' : undefined}
            aria-describedby={
              mergedErrors.imageUrl ? `${formId}-img-help ${formId}-img-err` : `${formId}-img-help`
            }
            placeholder="https://images.unsplash.com/..."
            className={inputClass}
          />
          <p id={`${formId}-img-help`} className="mt-1 text-xs text-forest/65">
            Enter an http:// or https:// image URL, or leave blank to use the storefront placeholder.
          </p>
          {mergedErrors.imageUrl && (
            <p
              id={`${formId}-img-err`}
              role="alert"
              className="mt-1 text-xs font-medium text-terracotta"
            >
              {mergedErrors.imageUrl}
            </p>
          )}
        </div>

        <div className="pt-1">
          <label
            htmlFor={`${formId}-active`}
            className="inline-flex items-center gap-2.5 cursor-pointer py-1"
          >
            <input
              id={`${formId}-active`}
              name="active"
              type="checkbox"
              checked={values.active}
              onChange={(e) => setField('active', e.target.checked)}
              className="h-4 w-4 rounded border-forest/30"
            />
            <span className="text-sm font-medium text-forest">
              Active on storefront (visible to customers)
            </span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-forest/15">
          <Link
            to={cancelTo}
            className={`mm-btn-secondary px-5 py-2.5 text-sm ${
              submitting ? 'pointer-events-none opacity-50' : ''
            }`}
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="mm-btn-terracotta px-6 py-2.5 text-sm font-semibold"
          >
            {submitting ? 'Saving product…' : submitLabel}
          </button>
        </div>
      </div>

      {/* Right: Live Image Preview Card */}
      <aside className="lg:col-span-4 rounded-2xl border border-forest/15 bg-sand/45 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-terracotta" aria-hidden="true" />
          <h2 className="font-serif text-2xl font-semibold text-forest">Image Preview</h2>
        </div>

        <div className="aspect-[4/5] w-full rounded-xl overflow-hidden border border-forest/15 bg-linen flex items-center justify-center">
          {canPreviewImage ? (
            <img
              src={trimmedImageUrl}
              alt={values.name.trim() || 'Product image preview'}
              onError={() => setPreviewFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-center p-6 text-forest/45 space-y-2">
              <ShoppingBag className="h-10 w-10" aria-hidden="true" />
              <p className="text-xs uppercase tracking-[0.16em]">
                {previewFailed ? 'Image could not be loaded' : 'No image URL provided'}
              </p>
              <p className="text-xs text-forest/60 max-w-[24ch]">
                {previewFailed
                  ? 'Verify the URL is reachable; storefront will fall back gracefully.'
                  : 'Paste an https:// image link to preview how this item appears in the catalog.'}
              </p>
            </div>
          )}
        </div>

        <div className="text-xs text-forest/75 space-y-1">
          <p className="font-medium text-forest">{values.name.trim() || 'Untitled Product'}</p>
          <p>{values.active ? 'Status: Active on storefront' : 'Status: Inactive (hidden from storefront)'}</p>
        </div>
      </aside>
    </form>
  );
}
