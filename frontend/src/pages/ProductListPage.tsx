import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import { categoryService } from '../services/categoryService';
import { productService } from '../services/productService';
import type { PagedResponse } from '../types/api';
import type { Category, Product, ProductQueryParams } from '../types/product';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { Pagination } from '../components/common/Pagination';
import { ProductCard } from '../components/products/ProductCard';
import { ProductFilters, type FilterFormValues } from '../components/products/ProductFilters';

type SortOption = NonNullable<ProductQueryParams['sort']>;

const ALLOWED_SORTS: SortOption[] = ['newest', 'price_asc', 'price_desc', 'name_asc'];
const PAGE_SIZE = 12;

function parseSort(raw: string | null): SortOption {
  if (raw && ALLOWED_SORTS.includes(raw as SortOption)) {
    return raw as SortOption;
  }
  return 'newest';
}

function parsePage(raw: string | null): number {
  const num = raw ? Number.parseInt(raw, 10) : 0;
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

/**
 * Morrow Market catalog page with URL-synced search, category filters, price range, sorting, and pagination.
 */
export function ProductListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const [productPage, setProductPage] = useState<PagedResponse<Product> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const sortSelectId = useId();

  const currentQuery = searchParams.get('q') ?? '';
  const currentCategorySlug = searchParams.get('categorySlug') ?? '';
  const currentMinPrice = searchParams.get('minPrice') ?? '';
  const currentMaxPrice = searchParams.get('maxPrice') ?? '';
  const currentInStockOnly = searchParams.get('inStockOnly') === 'true';
  const currentSort = parseSort(searchParams.get('sort'));
  const currentPage = parsePage(searchParams.get('page'));

  const filterValues: FilterFormValues = useMemo(
    () => ({
      q: currentQuery,
      categorySlug: currentCategorySlug,
      minPrice: currentMinPrice,
      maxPrice: currentMaxPrice,
      inStockOnly: currentInStockOnly,
    }),
    [currentQuery, currentCategorySlug, currentMinPrice, currentMaxPrice, currentInStockOnly],
  );

  const hasActiveFilters = Boolean(
    currentQuery ||
      currentCategorySlug ||
      currentMinPrice ||
      currentMaxPrice ||
      currentInStockOnly,
  );

  useEffect(() => {
    document.title = 'Catalog — Morrow Market';
    return () => {
      document.title = 'Morrow Market — Find your everyday, beautifully.';
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    categoryService
      .getCategories()
      .then((data) => {
        if (!cancelled) {
          setCategories(data);
        }
      })
      .catch(() => {
        // Categories filter gracefully degrades if categories fail while products still attempt load
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: ProductQueryParams = {
        q: currentQuery.trim() || undefined,
        categorySlug: currentCategorySlug || undefined,
        minPrice: currentMinPrice ? Number(currentMinPrice) : undefined,
        maxPrice: currentMaxPrice ? Number(currentMaxPrice) : undefined,
        inStockOnly: currentInStockOnly || undefined,
        sort: currentSort,
        page: currentPage,
        size: PAGE_SIZE,
      };
      const data = await productService.getProducts(params);
      setProductPage(data);
    } catch {
      setError(
        'We could not retrieve the catalog right now. Please confirm the backend API is running and try again.',
      );
    } finally {
      setLoading(false);
    }
  }, [
    currentQuery,
    currentCategorySlug,
    currentMinPrice,
    currentMaxPrice,
    currentInStockOnly,
    currentSort,
    currentPage,
  ]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const updateParams = (updates: Record<string, string | undefined>, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value === undefined || value === '') {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    });
    if (resetPage) {
      next.delete('page');
    }
    setSearchParams(next);
  };

  const handleApplyFilters = (next: FilterFormValues) => {
    updateParams({
      q: next.q || undefined,
      categorySlug: next.categorySlug || undefined,
      minPrice: next.minPrice || undefined,
      maxPrice: next.maxPrice || undefined,
      inStockOnly: next.inStockOnly ? 'true' : undefined,
    });
    setMobileFiltersOpen(false);
  };

  const handleSelectCategory = (slug: string) => {
    updateParams({ categorySlug: slug || undefined });
    setMobileFiltersOpen(false);
  };

  const handleToggleInStock = (checked: boolean) => {
    updateParams({ inStockOnly: checked ? 'true' : undefined });
  };

  const handleSortChange = (nextSort: SortOption) => {
    updateParams({ sort: nextSort === 'newest' ? undefined : nextSort });
  };

  const handlePageChange = (nextPage: number) => {
    updateParams({ page: nextPage <= 0 ? undefined : String(nextPage) }, false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetAll = () => {
    setSearchParams(new URLSearchParams());
    setMobileFiltersOpen(false);
  };

  const activeCategory = categories.find((c) => c.slug === currentCategorySlug);

  return (
    <div>
      {/* Catalog Editorial Header */}
      <section className="border-b border-forest/15 bg-sand/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
          <p className="mm-eyebrow">The Catalog</p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-forest mt-2">
            {activeCategory ? activeCategory.name : 'Everyday goods, thoughtfully arranged'}
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-forest/75 max-w-[60ch]">
            {activeCategory?.description ||
              'Explore durable objects across home, workspace, textiles, and quiet reading—priced transparently in Indian Rupees.'}
          </p>
        </div>
      </section>

      {/* Main Catalog Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
        {/* Toolbar: Result Summary, Mobile Filter Toggle, Sort */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-8 border-b border-forest/15">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              aria-expanded={mobileFiltersOpen}
              aria-controls="catalog-filter-panel"
              className="lg:hidden inline-flex min-h-[44px] items-center gap-2 rounded-full border border-forest/25 bg-sand/50 px-4 py-2 text-sm font-medium text-forest hover:bg-sand"
            >
              <SlidersHorizontal className="h-4 w-4 text-terracotta" aria-hidden="true" />
              {mobileFiltersOpen ? 'Hide filters' : 'Filters'}
            </button>

            <p aria-live="polite" className="text-sm text-forest/75 tabular-nums">
              {loading
                ? 'Updating selection…'
                : productPage
                  ? `Showing ${productPage.content.length} of ${productPage.totalElements} ${
                      productPage.totalElements === 1 ? 'piece' : 'pieces'
                    }`
                  : 'Catalog'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor={sortSelectId} className="text-xs font-semibold uppercase tracking-[0.14em] text-forest/70">
              Sort by
            </label>
            <select
              id={sortSelectId}
              name="sort"
              value={currentSort}
              onChange={(e) => handleSortChange(e.target.value as SortOption)}
              className="min-h-[44px] rounded-full border border-forest/20 bg-linen px-4 py-2 text-base sm:text-sm font-medium text-forest focus:border-forest focus:outline-none"
            >
              <option value="newest">Newest Arrivals</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name: A to Z</option>
            </select>
          </div>
        </div>

        {/* Active filter removable chips */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 mb-6">
            {currentQuery && (
              <button
                type="button"
                onClick={() => updateParams({ q: undefined })}
                className="inline-flex items-center gap-1.5 rounded-full border border-forest/20 bg-sand/60 px-3 py-1 text-xs font-medium text-forest hover:bg-sand"
              >
                Search: “{currentQuery}”
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {currentCategorySlug && (
              <button
                type="button"
                onClick={() => updateParams({ categorySlug: undefined })}
                className="inline-flex items-center gap-1.5 rounded-full border border-forest/20 bg-sand/60 px-3 py-1 text-xs font-medium text-forest hover:bg-sand"
              >
                Department: {activeCategory?.name ?? currentCategorySlug}
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {(currentMinPrice || currentMaxPrice) && (
              <button
                type="button"
                onClick={() => updateParams({ minPrice: undefined, maxPrice: undefined })}
                className="inline-flex items-center gap-1.5 rounded-full border border-forest/20 bg-sand/60 px-3 py-1 text-xs font-medium text-forest hover:bg-sand"
              >
                Price: {currentMinPrice ? `₹${currentMinPrice}` : '₹0'} –{' '}
                {currentMaxPrice ? `₹${currentMaxPrice}` : 'Any'}
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {currentInStockOnly && (
              <button
                type="button"
                onClick={() => updateParams({ inStockOnly: undefined })}
                className="inline-flex items-center gap-1.5 rounded-full border border-forest/20 bg-sand/60 px-3 py-1 text-xs font-medium text-forest hover:bg-sand"
              >
                In stock only
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Filter Sidebar / Mobile Collapsible */}
          <aside
            id="catalog-filter-panel"
            aria-label="Catalog filters"
            className={`lg:col-span-3 lg:sticky lg:top-28 ${
              mobileFiltersOpen ? 'block' : 'hidden lg:block'
            }`}
          >
            <ProductFilters
              categories={categories}
              values={filterValues}
              hasActiveFilters={hasActiveFilters}
              onApply={handleApplyFilters}
              onSelectCategory={handleSelectCategory}
              onToggleInStock={handleToggleInStock}
              onReset={handleResetAll}
            />
          </aside>

          {/* Catalog Content */}
          <div className="lg:col-span-9">
            {loading ? (
              <LoadingScreen compact message="Curating matching goods…" />
            ) : error ? (
              <ErrorState
                title="Unable to load catalog"
                message={error}
                onRetry={() => void loadProducts()}
                homeLink
              />
            ) : !productPage || productPage.content.length === 0 ? (
              <EmptyState
                title="No pieces match your selection"
                description={
                  hasActiveFilters
                    ? 'Try widening your price range, clearing the keyword search, or viewing all departments.'
                    : 'No active products are currently listed in this storefront.'
                }
                actionLabel={hasActiveFilters ? 'Reset all filters' : 'Return Home'}
                onAction={hasActiveFilters ? handleResetAll : undefined}
                actionTo={hasActiveFilters ? undefined : '/'}
              />
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                  {productPage.content.map((product) => (
                    <ProductCard key={product.id} product={product} showDescription />
                  ))}
                </div>

                <Pagination
                  page={productPage.page}
                  totalPages={productPage.totalPages}
                  onPageChange={handlePageChange}
                />
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
