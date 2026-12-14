import { FormEvent, useEffect, useId, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import type { InventoryItemResponse, UpdateStockRequest } from '../../types/admin';

interface AdminStockDialogProps {
  item: InventoryItemResponse | null;
  submitting: boolean;
  serverError: string | null;
  onSubmit: (productId: number, payload: UpdateStockRequest) => Promise<void>;
  onClose: () => void;
}

type StockUpdateMode = 'absolute' | 'adjustment';

const INT_REGEX = /^\d+$/;
const SIGNED_INT_REGEX = /^[+-]?\d+$/;

/**
 * Native modal dialog distinguishing exact stock replacement vs signed delta adjustment.
 */
export function AdminStockDialog({
  item,
  submitting,
  serverError,
  onSubmit,
  onClose,
}: AdminStockDialogProps) {
  const [mode, setMode] = useState<StockUpdateMode>('absolute');
  const [inputValue, setInputValue] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);

  const titleId = useId();
  const descId = useId();
  const valueId = useId();
  const valueErrId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (item) {
      setMode('absolute');
      setInputValue(String(item.stockQuantity));
      setFieldError(null);
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        } else {
          dialog.setAttribute('open', '');
        }
      }
    } else if (dialog.open) {
      dialog.close('');
    }
  }, [item]);

  const handleModeChange = (nextMode: StockUpdateMode) => {
    setMode(nextMode);
    setFieldError(null);
    if (nextMode === 'absolute' && item) {
      setInputValue(String(item.stockQuantity));
    } else {
      setInputValue('');
    }
  };

  const validateAndBuildPayload = (): UpdateStockRequest | null => {
    if (!item) return null;
    const trimmed = inputValue.trim();

    if (mode === 'absolute') {
      if (!trimmed || !INT_REGEX.test(trimmed)) {
        setFieldError('Stock quantity must be a whole number (0 or greater).');
        return null;
      }
      const targetQty = Number(trimmed);
      if (targetQty < 0) {
        setFieldError('Stock quantity cannot be negative.');
        return null;
      }
      return { stockQuantity: targetQty };
    }

    if (!trimmed || !SIGNED_INT_REGEX.test(trimmed)) {
      setFieldError('Enter a non-zero whole number adjustment (for example, +5 or -3).');
      return null;
    }
    const delta = Number(trimmed);
    if (delta === 0) {
      setFieldError('Adjustment cannot be zero.');
      return null;
    }
    const resulting = item.stockQuantity + delta;
    if (resulting < 0) {
      setFieldError(
        `Resulting stock cannot be negative (current ${item.stockQuantity} + adjustment ${delta} = ${resulting}).`,
      );
      return null;
    }
    return { adjustment: delta };
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!item || submitting || submittingRef.current) return;

    const payload = validateAndBuildPayload();
    if (!payload) {
      inputRef.current?.focus();
      return;
    }

    setFieldError(null);
    submittingRef.current = true;
    try {
      await onSubmit(item.productId, payload);
    } finally {
      submittingRef.current = false;
    }
  };

  const trimmed = inputValue.trim();
  const parsedDelta =
    mode === 'adjustment' && SIGNED_INT_REGEX.test(trimmed) ? Number(trimmed) : null;
  const previewStock =
    item && parsedDelta !== null ? item.stockQuantity + parsedDelta : null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(e) => {
        if (submitting) {
          e.preventDefault();
        }
      }}
      onClose={() => {
        if (dialogRef.current) {
          dialogRef.current.returnValue = '';
        }
        onClose();
      }}
      className="w-full max-w-lg rounded-2xl border border-forest/20 bg-linen p-6 sm:p-8 text-forest shadow-editorial"
    >
      {item && (
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-5">
          <div>
            <p className="mm-eyebrow text-[11px]">Inventory Update</p>
            <h2 id={titleId} className="font-serif text-2xl sm:text-3xl font-semibold mt-1">
              Update Stock — {item.name}
            </h2>
            <p id={descId} className="mt-1 text-xs sm:text-sm text-forest/75">
              SKU <span className="font-mono font-semibold">{item.sku}</span> · Current stock:{' '}
              <span className="font-semibold tabular-nums">{item.stockQuantity} units</span>
            </p>
          </div>

          {serverError && (
            <div
              role="alert"
              className="rounded-xl border border-terracotta/50 bg-terracotta/15 px-4 py-3 flex items-start gap-2.5 text-sm text-forest"
            >
              <AlertCircle className="h-4 w-4 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          <fieldset className="space-y-2.5">
            <legend className="mm-eyebrow text-[11px] mb-1">Update Method</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                className={`flex items-start gap-2.5 rounded-xl border p-3.5 cursor-pointer transition-colors ${
                  mode === 'absolute'
                    ? 'border-forest bg-sand/55'
                    : 'border-forest/15 bg-sand/20 hover:border-forest/30'
                }`}
              >
                <input
                  type="radio"
                  name="stockUpdateMode"
                  value="absolute"
                  checked={mode === 'absolute'}
                  onChange={() => handleModeChange('absolute')}
                  className="mt-0.5 h-4 w-4 shrink-0"
                />
                <div className="text-xs sm:text-sm">
                  <p className="font-semibold text-forest">Set exact quantity</p>
                  <p className="text-forest/70 text-xs mt-0.5">
                    Replace stock count directly (0 or higher).
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-2.5 rounded-xl border p-3.5 cursor-pointer transition-colors ${
                  mode === 'adjustment'
                    ? 'border-forest bg-sand/55'
                    : 'border-forest/15 bg-sand/20 hover:border-forest/30'
                }`}
              >
                <input
                  type="radio"
                  name="stockUpdateMode"
                  value="adjustment"
                  checked={mode === 'adjustment'}
                  onChange={() => handleModeChange('adjustment')}
                  className="mt-0.5 h-4 w-4 shrink-0"
                />
                <div className="text-xs sm:text-sm">
                  <p className="font-semibold text-forest">Adjust stock (+/-)</p>
                  <p className="text-forest/70 text-xs mt-0.5">
                    Add (+5) or deduct (-3) from current stock.
                  </p>
                </div>
              </label>
            </div>
          </fieldset>

          <div>
            <label htmlFor={valueId} className="block mm-eyebrow mb-1.5">
              {mode === 'absolute' ? 'New stock quantity' : 'Signed stock adjustment (+/-)'}
            </label>
            <input
              ref={inputRef}
              id={valueId}
              name="stockValue"
              type="text"
              inputMode={mode === 'absolute' ? 'numeric' : 'text'}
              required
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
                if (fieldError) setFieldError(null);
              }}
              aria-invalid={fieldError ? 'true' : undefined}
              aria-describedby={fieldError ? valueErrId : undefined}
              placeholder={mode === 'absolute' ? 'e.g. 25' : 'e.g. +5 or -3'}
              className="w-full min-h-[48px] rounded-xl border border-forest/20 bg-sand/25 px-4 py-2.5 text-base sm:text-sm text-forest placeholder:text-forest/45 focus:border-forest focus:outline-none"
            />
            {mode === 'adjustment' && previewStock !== null && !fieldError && (
              <p
                className={`mt-1.5 text-xs font-medium tabular-nums ${
                  previewStock < 0 ? 'text-terracotta' : 'text-forest/75'
                }`}
              >
                Resulting stock preview: {item.stockQuantity} → {previewStock} units
              </p>
            )}
            {fieldError && (
              <p id={valueErrId} role="alert" className="mt-1.5 text-xs font-medium text-terracotta">
                {fieldError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-forest/15">
            <button
              type="button"
              autoFocus
              onClick={onClose}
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
              {submitting
                ? 'Updating stock…'
                : mode === 'absolute'
                  ? 'Apply exact stock'
                  : 'Apply adjustment'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
