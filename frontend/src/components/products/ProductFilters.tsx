import { FormEvent, useEffect, useId, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { Category } from '../../types/product';

export interface FilterFormValues {
  q: string;
  categorySlug: string;
  minPrice: string;
  maxPrice: string;
  inStockOnly: boolean;
}

interface ProductFiltersProps {
  categories: Category[];
  values: FilterFormValues;
  hasActiveFilters: boolean;
  onApply: (next: FilterFormValues) => void;
  onSelectCategory: (categorySlug: string) => void;
  onToggleInStock: (inStockOnly: boolean) => void;
  onReset: () => void;
}

/**
 * Editorial sidebar / drawer filter controls for the Morrow Market catalog.
 */
export function ProductFilters({
  categories,
  values,
  hasActiveFilters,
  onApply,
  onSelectCategory,
  onToggleInStock,
  onReset,
}: ProductFiltersProps) {
  const [queryInput, setQueryInput] = useState(values.q);
  const [minPriceInput, setMinPriceInput] = useState(values.minPrice);
  const [maxPriceInput, setMaxPriceInput] = useState(values.maxPrice);
  const [priceError, setPriceError] = useState<string | null>(null);

  const searchId = useId();
  const minPriceId = useId();
  const maxPriceId = useId();
  const inStockId = useId();
  const priceErrorId = useId();

  useEffect(() => {
    setQueryInput(values.q);
    setMinPriceInput(values.minPrice);
    setMaxPriceInput(values.maxPrice);
    setPriceError(null);
  }, [values.q, values.minPrice, values.maxPrice]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const minVal = minPriceInput.trim();
    const maxVal = maxPriceInput.trim();

    if (minVal && Number(minVal) < 0) {
      setPriceError('Minimum price cannot be negative.');
      return;
    }
    if (maxVal && Number(maxVal) < 0) {
      setPriceError('Maximum price cannot be negative.');
      return;
    }
    if (minVal && maxVal && Number(minVal) > Number(maxVal)) {
      setPriceError('Minimum price cannot exceed maximum price.');
      return;
    }

    setPriceError(null);
    onApply({
      q: queryInput.trim(),
      categorySlug: values.categorySlug,
      minPrice: minVal,
      maxPrice: maxVal,
      inStockOnly: values.inStockOnly,
    });
  };

  return (
    <div className="rounded-xl border border-forest/15 bg-sand/35 p-5 sm:p-6 space-y-6">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-forest/15">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-terracotta" aria-hidden="true" />
          <h2 className="font-serif text-2xl font-semibold text-forest">Refine</h2>
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-xs font-medium text-terracotta hover:text-forest transition-colors"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear all
          </button>
        )}
      </div>

      {/* Category selection */}
      <fieldset className="space-y-2.5">
        <legend className="mm-eyebrow">Departments</legend>
        <div className="space-y-1 pt-1">
          <button
            type="button"
            onClick={() => onSelectCategory('')}
            aria-pressed={values.categorySlug === ''}
            className={`w-full text-left rounded-lg px-3 py-2 text-sm transition-colors flex items-center justify-between ${
              values.categorySlug === ''
                ? 'bg-forest text-linen font-medium'
                : 'text-forest/80 hover:bg-sand/70 hover:text-forest'
            }`}
          >
            <span>All collections</span>
          </button>
          {categories.map((cat) => {
            const active = values.categorySlug === cat.slug;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.slug)}
                aria-pressed={active}
                className={`w-full text-left rounded-lg px-3 py-2 text-sm transition-colors flex items-center justify-between ${
                  active
                    ? 'bg-forest text-linen font-medium'
                    : 'text-forest/80 hover:bg-sand/70 hover:text-forest'
                }`}
              >
                <span>{cat.name}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Search and Price Filter Form */}
      <form
        role="search"
        onSubmit={handleSubmit}
        className="space-y-5 border-t border-forest/15 pt-5"
      >
          <div>
            <label htmlFor={searchId} className="block mm-eyebrow mb-2">
              Keyword
            </label>
            <div className="relative">
              <Search
                className="h-4 w-4 text-forest/55 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id={searchId}
                name="q"
                type="search"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="Name, material, SKU…"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="w-full min-h-[44px] rounded-xl border border-forest/20 bg-linen pl-9 pr-3 py-2 text-base sm:text-sm text-forest placeholder:text-forest/45 focus:border-forest focus:outline-none"
              />
            </div>
          </div>

          <fieldset className="space-y-2.5">
            <legend className="mm-eyebrow">Price Range (INR)</legend>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label htmlFor={minPriceId} className="block text-xs text-forest/75 mb-1">
                  Min (₹)
                </label>
                <input
                  id={minPriceId}
                  name="minPrice"
                  type="number"
                  min={0}
                  step="1"
                  inputMode="numeric"
                  value={minPriceInput}
                  onChange={(e) => {
                    setMinPriceInput(e.target.value);
                    if (priceError) setPriceError(null);
                  }}
                  aria-invalid={priceError ? 'true' : undefined}
                  aria-describedby={priceError ? priceErrorId : undefined}
                  placeholder="0"
                  className="w-full min-h-[44px] rounded-xl border border-forest/20 bg-linen px-3 py-2 text-base sm:text-sm tabular-nums text-forest placeholder:text-forest/45 focus:border-forest focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor={maxPriceId} className="block text-xs text-forest/75 mb-1">
                  Max (₹)
                </label>
                <input
                  id={maxPriceId}
                  name="maxPrice"
                  type="number"
                  min={0}
                  step="1"
                  inputMode="numeric"
                  value={maxPriceInput}
                  onChange={(e) => {
                    setMaxPriceInput(e.target.value);
                    if (priceError) setPriceError(null);
                  }}
                  aria-invalid={priceError ? 'true' : undefined}
                  aria-describedby={priceError ? priceErrorId : undefined}
                  placeholder="Any"
                  className="w-full min-h-[44px] rounded-xl border border-forest/20 bg-linen px-3 py-2 text-base sm:text-sm tabular-nums text-forest placeholder:text-forest/45 focus:border-forest focus:outline-none"
                />
              </div>
            </div>
            {priceError && (
              <p id={priceErrorId} role="alert" className="text-xs font-medium text-terracotta">
                {priceError}
              </p>
            )}
          </fieldset>

          <div className="flex items-center gap-2.5 pt-1">
            <input
              id={inStockId}
              name="inStockOnly"
              type="checkbox"
              checked={values.inStockOnly}
              onChange={(e) => onToggleInStock(e.target.checked)}
              className="h-4 w-4 rounded border-forest/30 accent-forest cursor-pointer"
            />
            <label htmlFor={inStockId} className="text-sm text-forest cursor-pointer select-none">
              In stock &amp; ready to ship
            </label>
          </div>

          <button type="submit" className="mm-btn-primary w-full py-2.5">
            Apply filters
          </button>
      </form>
    </div>
  );
}
