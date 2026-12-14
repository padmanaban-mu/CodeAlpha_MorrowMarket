import { FormEvent, useEffect, useId, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import type { AdminCategoryRequest } from '../../types/admin';
import type { Category } from '../../types/product';

interface AdminCategoryFormProps {
  initialCategory?: Category | null;
  onSubmit: (payload: AdminCategoryRequest) => Promise<void>;
  onCancel: () => void;
  submitLabel: string;
  submitting: boolean;
  serverError: string | null;
  serverFieldErrors?: Partial<Record<keyof AdminCategoryRequest, string>>;
}

type CategoryFieldErrors = Partial<Record<keyof AdminCategoryRequest, string>>;

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function validateCategoryValues(values: {
  name: string;
  slug: string;
  description: string;
}): CategoryFieldErrors {
  const errors: CategoryFieldErrors = {};

  const name = values.name.trim();
  if (!name) {
    errors.name = 'Category name is required.';
  } else if (name.length < 2 || name.length > 100) {
    errors.name = 'Category name must be between 2 and 100 characters.';
  }

  const slug = values.slug.trim();
  if (slug.length > 120) {
    errors.slug = 'Category slug must not exceed 120 characters.';
  } else if (slug && !SLUG_REGEX.test(slug)) {
    errors.slug = 'Slug must contain only lowercase letters, numbers, and hyphens.';
  }

  if (values.description.trim().length > 1000) {
    errors.description = 'Description must not exceed 1000 characters.';
  }

  return errors;
}

/**
 * Reusable create/edit category form aligned with backend CategoryRequest validation rules.
 */
export function AdminCategoryForm({
  initialCategory,
  onSubmit,
  onCancel,
  submitLabel,
  submitting,
  serverError,
  serverFieldErrors,
}: AdminCategoryFormProps) {
  const [name, setName] = useState(initialCategory?.name ?? '');
  const [slug, setSlug] = useState(initialCategory?.slug ?? '');
  const [description, setDescription] = useState(initialCategory?.description ?? '');
  const [fieldErrors, setFieldErrors] = useState<CategoryFieldErrors>({});

  const nameRef = useRef<HTMLInputElement>(null);
  const slugRef = useRef<HTMLInputElement>(null);
  const descRef = useRef<HTMLTextAreaElement>(null);
  const submittingRef = useRef(false);

  const formId = useId();

  useEffect(() => {
    setName(initialCategory?.name ?? '');
    setSlug(initialCategory?.slug ?? '');
    setDescription(initialCategory?.description ?? '');
    setFieldErrors({});
  }, [initialCategory]);

  const mergedErrors: CategoryFieldErrors = { ...serverFieldErrors, ...fieldErrors };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || submittingRef.current) return;

    const validation = validateCategoryValues({ name, slug, description });
    if (Object.values(validation).some(Boolean)) {
      setFieldErrors(validation);
      if (validation.name) nameRef.current?.focus();
      else if (validation.slug) slugRef.current?.focus();
      else if (validation.description) descRef.current?.focus();
      return;
    }

    setFieldErrors({});
    submittingRef.current = true;
    try {
      await onSubmit({
        name: name.trim(),
        slug: slug.trim(),
        description: description.trim() || undefined,
      });
    } finally {
      submittingRef.current = false;
    }
  };

  const inputClass =
    'w-full min-h-[48px] rounded-xl border border-forest/20 bg-linen px-4 py-2.5 text-base sm:text-sm text-forest placeholder:text-forest/45 focus:border-forest focus:outline-none';

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      noValidate
      className="rounded-2xl border border-forest/15 bg-sand/40 p-5 sm:p-6 space-y-4"
    >
      <h2 className="font-serif text-2xl font-semibold text-forest">
        {initialCategory ? `Edit "${initialCategory.name}"` : 'Add Category'}
      </h2>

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
        <div>
          <label htmlFor={`${formId}-name`} className="block mm-eyebrow mb-1.5">
            Category name <span aria-hidden="true">*</span>
          </label>
          <input
            ref={nameRef}
            id={`${formId}-name`}
            name="name"
            type="text"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (fieldErrors.name) {
                setFieldErrors((prev) => ({ ...prev, name: undefined }));
              }
            }}
            onBlur={() => {
              if (name.trim()) {
                const v = validateCategoryValues({ name, slug, description });
                setFieldErrors((prev) => ({ ...prev, name: v.name }));
              }
            }}
            aria-invalid={mergedErrors.name ? 'true' : undefined}
            aria-describedby={mergedErrors.name ? `${formId}-name-err` : undefined}
            placeholder="Ceramics & Stoneware"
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
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              if (fieldErrors.slug) {
                setFieldErrors((prev) => ({ ...prev, slug: undefined }));
              }
            }}
            onBlur={() => {
              if (slug.trim()) {
                const v = validateCategoryValues({ name, slug, description });
                setFieldErrors((prev) => ({ ...prev, slug: v.slug }));
              }
            }}
            aria-invalid={mergedErrors.slug ? 'true' : undefined}
            aria-describedby={
              mergedErrors.slug ? `${formId}-slug-help ${formId}-slug-err` : `${formId}-slug-help`
            }
            placeholder="Auto-generated if blank"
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

      <div>
        <label htmlFor={`${formId}-description`} className="block mm-eyebrow mb-1.5">
          Description (optional)
        </label>
        <textarea
          ref={descRef}
          id={`${formId}-description`}
          name="description"
          rows={3}
          maxLength={1000}
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            if (fieldErrors.description) {
              setFieldErrors((prev) => ({ ...prev, description: undefined }));
            }
          }}
          aria-invalid={mergedErrors.description ? 'true' : undefined}
          aria-describedby={mergedErrors.description ? `${formId}-desc-err` : undefined}
          placeholder="Describe the goods curated under this category."
          className="w-full rounded-xl border border-forest/20 bg-linen px-4 py-3 text-base sm:text-sm text-forest placeholder:text-forest/45 focus:border-forest focus:outline-none"
        />
        {mergedErrors.description && (
          <p
            id={`${formId}-desc-err`}
            role="alert"
            className="mt-1 text-xs font-medium text-terracotta"
          >
            {mergedErrors.description}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="mm-btn-secondary px-5 py-2.5 text-sm"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="mm-btn-terracotta px-6 py-2.5 text-sm font-semibold"
        >
          {submitting ? 'Saving category…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
