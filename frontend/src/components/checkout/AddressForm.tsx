import { FormEvent, useEffect, useId, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import type { Address, AddressRequest } from '../../types/address';

interface AddressFormProps {
  initialAddress?: Address | null;
  onSubmit: (payload: AddressRequest) => Promise<void>;
  onCancel?: () => void;
  submitLabel: string;
  submitting: boolean;
  serverError: string | null;
  serverFieldErrors?: Partial<Record<keyof AddressRequest, string>>;
}

type AddressFieldErrors = Partial<Record<keyof AddressRequest, string>>;

function validateAddressValues(values: AddressRequest): AddressFieldErrors {
  const errors: AddressFieldErrors = {};

  const recipient = values.recipientName.trim();
  if (!recipient) {
    errors.recipientName = 'Recipient name is required.';
  } else if (recipient.length < 2 || recipient.length > 120) {
    errors.recipientName = 'Recipient name must be between 2 and 120 characters.';
  }

  const phone = values.phone.trim();
  if (!phone) {
    errors.phone = 'Phone number is required.';
  } else if (phone.length < 7 || phone.length > 30) {
    errors.phone = 'Phone number must be between 7 and 30 characters.';
  }

  const line1 = values.streetLine1.trim();
  if (!line1) {
    errors.streetLine1 = 'Street address line 1 is required.';
  } else if (line1.length > 255) {
    errors.streetLine1 = 'Street line 1 must not exceed 255 characters.';
  }

  if (values.streetLine2 && values.streetLine2.trim().length > 255) {
    errors.streetLine2 = 'Street line 2 must not exceed 255 characters.';
  }

  const city = values.city.trim();
  if (!city) {
    errors.city = 'City is required.';
  } else if (city.length > 100) {
    errors.city = 'City must not exceed 100 characters.';
  }

  const state = values.state.trim();
  if (!state) {
    errors.state = 'State is required.';
  } else if (state.length > 100) {
    errors.state = 'State must not exceed 100 characters.';
  }

  const postalCode = values.postalCode.trim();
  if (!postalCode) {
    errors.postalCode = 'Postal code is required.';
  } else if (postalCode.length < 4 || postalCode.length > 20) {
    errors.postalCode = 'Postal code must be between 4 and 20 characters.';
  }

  const country = values.country.trim();
  if (!country) {
    errors.country = 'Country is required.';
  } else if (country.length > 100) {
    errors.country = 'Country must not exceed 100 characters.';
  }

  return errors;
}

/**
 * Accessible delivery address form aligned with backend AddressRequest validation rules.
 */
export function AddressForm({
  initialAddress,
  onSubmit,
  onCancel,
  submitLabel,
  submitting,
  serverError,
  serverFieldErrors,
}: AddressFormProps) {
  const [recipientName, setRecipientName] = useState(initialAddress?.recipientName ?? '');
  const [phone, setPhone] = useState(initialAddress?.phone ?? '');
  const [streetLine1, setStreetLine1] = useState(initialAddress?.streetLine1 ?? '');
  const [streetLine2, setStreetLine2] = useState(initialAddress?.streetLine2 ?? '');
  const [city, setCity] = useState(initialAddress?.city ?? '');
  const [state, setState] = useState(initialAddress?.state ?? '');
  const [postalCode, setPostalCode] = useState(initialAddress?.postalCode ?? '');
  const [country, setCountry] = useState(initialAddress?.country ?? 'India');
  const [isDefault, setIsDefault] = useState(initialAddress?.isDefault ?? true);
  const [fieldErrors, setFieldErrors] = useState<AddressFieldErrors>({});

  const recipientRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const line1Ref = useRef<HTMLInputElement>(null);
  const cityRef = useRef<HTMLInputElement>(null);
  const stateRef = useRef<HTMLInputElement>(null);
  const postalRef = useRef<HTMLInputElement>(null);
  const countryRef = useRef<HTMLInputElement>(null);

  const formId = useId();

  useEffect(() => {
    setRecipientName(initialAddress?.recipientName ?? '');
    setPhone(initialAddress?.phone ?? '');
    setStreetLine1(initialAddress?.streetLine1 ?? '');
    setStreetLine2(initialAddress?.streetLine2 ?? '');
    setCity(initialAddress?.city ?? '');
    setState(initialAddress?.state ?? '');
    setPostalCode(initialAddress?.postalCode ?? '');
    setCountry(initialAddress?.country ?? 'India');
    setIsDefault(initialAddress?.isDefault ?? true);
    setFieldErrors({});
  }, [initialAddress]);

  const mergedErrors: AddressFieldErrors = { ...serverFieldErrors, ...fieldErrors };

  const currentPayload = (): AddressRequest => ({
    recipientName: recipientName.trim(),
    phone: phone.trim(),
    streetLine1: streetLine1.trim(),
    streetLine2: streetLine2.trim() || undefined,
    city: city.trim(),
    state: state.trim(),
    postalCode: postalCode.trim(),
    country: country.trim(),
    isDefault,
  });

  const clearFieldError = (field: keyof AddressRequest) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleFieldBlur = (field: keyof AddressRequest, currentValue: string) => {
    if (!currentValue.trim()) return;
    const all = validateAddressValues(currentPayload());
    setFieldErrors((prev) => ({ ...prev, [field]: all[field] }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const payload = currentPayload();
    const validation = validateAddressValues(payload);
    if (Object.values(validation).some(Boolean)) {
      setFieldErrors(validation);
      if (validation.recipientName) recipientRef.current?.focus();
      else if (validation.phone) phoneRef.current?.focus();
      else if (validation.streetLine1) line1Ref.current?.focus();
      else if (validation.city) cityRef.current?.focus();
      else if (validation.state) stateRef.current?.focus();
      else if (validation.postalCode) postalRef.current?.focus();
      else if (validation.country) countryRef.current?.focus();
      return;
    }

    setFieldErrors({});
    await onSubmit(payload);
  };

  const inputClass =
    'w-full min-h-[48px] rounded-xl border border-forest/20 bg-linen px-4 py-2.5 text-base sm:text-sm text-forest placeholder:text-forest/45 focus:border-forest focus:outline-none';

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      noValidate
      className="rounded-2xl border border-forest/15 bg-linen/90 p-5 sm:p-6 space-y-4"
    >
      <h3 className="font-serif text-xl sm:text-2xl font-semibold text-forest">
        {initialAddress ? 'Edit delivery address' : 'Add a delivery address'}
      </h3>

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
          <label htmlFor={`${formId}-recipient`} className="block mm-eyebrow mb-1.5">
            Recipient name <span aria-hidden="true">*</span>
          </label>
          <input
            ref={recipientRef}
            id={`${formId}-recipient`}
            name="recipientName"
            type="text"
            autoComplete="name"
            required
            value={recipientName}
            onChange={(e) => {
              setRecipientName(e.target.value);
              clearFieldError('recipientName');
            }}
            onBlur={() => handleFieldBlur('recipientName', recipientName)}
            aria-invalid={mergedErrors.recipientName ? 'true' : undefined}
            aria-describedby={mergedErrors.recipientName ? `${formId}-recipient-err` : undefined}
            placeholder="Ananya Sharma"
            className={inputClass}
          />
          {mergedErrors.recipientName && (
            <p
              id={`${formId}-recipient-err`}
              role="alert"
              className="mt-1 text-xs font-medium text-terracotta"
            >
              {mergedErrors.recipientName}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={`${formId}-phone`} className="block mm-eyebrow mb-1.5">
            Phone number <span aria-hidden="true">*</span>
          </label>
          <input
            ref={phoneRef}
            id={`${formId}-phone`}
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              clearFieldError('phone');
            }}
            onBlur={() => handleFieldBlur('phone', phone)}
            aria-invalid={mergedErrors.phone ? 'true' : undefined}
            aria-describedby={mergedErrors.phone ? `${formId}-phone-err` : undefined}
            placeholder="+91 98765 43210"
            className={inputClass}
          />
          {mergedErrors.phone && (
            <p
              id={`${formId}-phone-err`}
              role="alert"
              className="mt-1 text-xs font-medium text-terracotta"
            >
              {mergedErrors.phone}
            </p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor={`${formId}-line1`} className="block mm-eyebrow mb-1.5">
          Street address line 1 <span aria-hidden="true">*</span>
        </label>
        <input
          ref={line1Ref}
          id={`${formId}-line1`}
          name="streetLine1"
          type="text"
          autoComplete="address-line1"
          required
          value={streetLine1}
          onChange={(e) => {
            setStreetLine1(e.target.value);
            clearFieldError('streetLine1');
          }}
          onBlur={() => handleFieldBlur('streetLine1', streetLine1)}
          aria-invalid={mergedErrors.streetLine1 ? 'true' : undefined}
          aria-describedby={mergedErrors.streetLine1 ? `${formId}-line1-err` : undefined}
          placeholder="42 MG Road, Indiranagar"
          className={inputClass}
        />
        {mergedErrors.streetLine1 && (
          <p
            id={`${formId}-line1-err`}
            role="alert"
            className="mt-1 text-xs font-medium text-terracotta"
          >
            {mergedErrors.streetLine1}
          </p>
        )}
      </div>

      <div>
        <label htmlFor={`${formId}-line2`} className="block mm-eyebrow mb-1.5">
          Apartment, suite, landmark (optional)
        </label>
        <input
          id={`${formId}-line2`}
          name="streetLine2"
          type="text"
          autoComplete="address-line2"
          value={streetLine2}
          onChange={(e) => {
            setStreetLine2(e.target.value);
            clearFieldError('streetLine2');
          }}
          placeholder="Near 100ft Road"
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${formId}-city`} className="block mm-eyebrow mb-1.5">
            City <span aria-hidden="true">*</span>
          </label>
          <input
            ref={cityRef}
            id={`${formId}-city`}
            name="city"
            type="text"
            autoComplete="address-level2"
            required
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              clearFieldError('city');
            }}
            onBlur={() => handleFieldBlur('city', city)}
            aria-invalid={mergedErrors.city ? 'true' : undefined}
            aria-describedby={mergedErrors.city ? `${formId}-city-err` : undefined}
            placeholder="Bengaluru"
            className={inputClass}
          />
          {mergedErrors.city && (
            <p
              id={`${formId}-city-err`}
              role="alert"
              className="mt-1 text-xs font-medium text-terracotta"
            >
              {mergedErrors.city}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={`${formId}-state`} className="block mm-eyebrow mb-1.5">
            State <span aria-hidden="true">*</span>
          </label>
          <input
            ref={stateRef}
            id={`${formId}-state`}
            name="state"
            type="text"
            autoComplete="address-level1"
            required
            value={state}
            onChange={(e) => {
              setState(e.target.value);
              clearFieldError('state');
            }}
            onBlur={() => handleFieldBlur('state', state)}
            aria-invalid={mergedErrors.state ? 'true' : undefined}
            aria-describedby={mergedErrors.state ? `${formId}-state-err` : undefined}
            placeholder="Karnataka"
            className={inputClass}
          />
          {mergedErrors.state && (
            <p
              id={`${formId}-state-err`}
              role="alert"
              className="mt-1 text-xs font-medium text-terracotta"
            >
              {mergedErrors.state}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${formId}-postal`} className="block mm-eyebrow mb-1.5">
            Postal / PIN code <span aria-hidden="true">*</span>
          </label>
          <input
            ref={postalRef}
            id={`${formId}-postal`}
            name="postalCode"
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            required
            value={postalCode}
            onChange={(e) => {
              setPostalCode(e.target.value);
              clearFieldError('postalCode');
            }}
            onBlur={() => handleFieldBlur('postalCode', postalCode)}
            aria-invalid={mergedErrors.postalCode ? 'true' : undefined}
            aria-describedby={mergedErrors.postalCode ? `${formId}-postal-err` : undefined}
            placeholder="560038"
            className={inputClass}
          />
          {mergedErrors.postalCode && (
            <p
              id={`${formId}-postal-err`}
              role="alert"
              className="mt-1 text-xs font-medium text-terracotta"
            >
              {mergedErrors.postalCode}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={`${formId}-country`} className="block mm-eyebrow mb-1.5">
            Country <span aria-hidden="true">*</span>
          </label>
          <input
            ref={countryRef}
            id={`${formId}-country`}
            name="country"
            type="text"
            autoComplete="country-name"
            required
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              clearFieldError('country');
            }}
            onBlur={() => handleFieldBlur('country', country)}
            aria-invalid={mergedErrors.country ? 'true' : undefined}
            aria-describedby={mergedErrors.country ? `${formId}-country-err` : undefined}
            placeholder="India"
            className={inputClass}
          />
          {mergedErrors.country && (
            <p
              id={`${formId}-country-err`}
              role="alert"
              className="mt-1 text-xs font-medium text-terracotta"
            >
              {mergedErrors.country}
            </p>
          )}
        </div>
      </div>

      <div className="pt-1">
        <label htmlFor={`${formId}-default`} className="inline-flex items-center gap-2.5 cursor-pointer py-1">
          <input
            id={`${formId}-default`}
            name="isDefault"
            type="checkbox"
            checked={isDefault}
            onChange={(e) => setIsDefault(e.target.checked)}
            className="h-4 w-4 rounded border-forest/30"
          />
          <span className="text-sm text-forest">Set as default delivery address</span>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="mm-btn-secondary px-5 py-2.5 text-sm"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="mm-btn-primary px-6 py-2.5 text-sm"
        >
          {submitting ? 'Saving address…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
