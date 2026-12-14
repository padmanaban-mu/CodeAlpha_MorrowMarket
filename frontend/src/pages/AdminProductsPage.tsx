import { FormEvent, useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import axios from 'axios';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { adminService } from '../services/adminService';
import type { ApiErrorResponse, PagedResponse } from '../types/api';
import type { AdminProductQueryParams } from '../types/admin';
import type { Category, Product } from '../types/product';
import { formatCurrency } from '../utils/formatCurrency';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { EmptyState } from '../components/common/EmptyState';

const ADMIN_PRODUCTS_PAGE_SIZE = 10;

function extractAdminError(err: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorResponse>(err)) {
    return err.response?.data?.message || fallback;
  }
  return fallback;
}

/**
 * Administrative catalog list supporting search, category/availability filtering, sorting,
 * inline activation toggling, and soft-delete confirmation.
 */
export function AdminProductsPage() {
  const location = useLocation();
  const routeState = location.state as { statusMessage?: string } | null;

  const [productsPage, setProductsPage] = useState<PagedResponse<Product> | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [sort, setSort] = useState<NonNullable<AdminProductQueryParams['sort']>>('newest');
  const [page, setPage] = useState(0);

  const [pendingToggleIds, setPendingToggleIds] = useState<number[]>([]);
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(
    routeState?.statusMessage ?? null,
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});

  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const tableCaptionId = useId();
  const deleteTitleId = useId();
  const deleteDescId = useId();
  const searchId = useId();
  const categorySelectId = useId();
  const availabilitySelectId = useId();
  const sortSelectId = useId();

  useEffect(() => {
    document.title = 'Product Management — Morrow Market Admin';
    return () => {
      document.title = 'Morrow Market — Find your everyday, beautifully.';
    };
  }, []);

  useEffect(() => {
    adminService
      .getAdminCategories()
      .then(setCategories)
      .catch(() => {
        // Keep filter optional if categories fail independently
      });
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params: AdminProductQueryParams = {
        q: appliedQuery || undefined,
        categoryId: categoryId ? Number(categoryId) : undefined,
        active:
          availabilityFilter === 'all' ? undefined : availabilityFilter === 'active',
        sort,
        page,
        size: ADMIN_PRODUCTS_PAGE_SIZE,
      };
      const data = await adminService.getProducts(params);
      setProductsPage(data);
    } catch (err) {
      setLoadError(extractAdminError(err, 'Unable to load catalog products right now.'));
    } finally {
      setLoading(false);
    }
  }, [appliedQuery, categoryId, availabilityFilter, sort, page]);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(0);
    setAppliedQuery(searchInput.trim());
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedQuery('');
    setCategoryId('');
    setAvailabilityFilter('all');
    setSort('newest');
    setPage(0);
  };

  const handleToggleAvailability = async (product: Product) => {
    if (pendingToggleIds.includes(product.id) || isDeleting) return;

    setActionError(null);
    setStatusMessage(null);
    setPendingToggleIds((prev) => [...prev, product.id]);

    try {
      const updated = await adminService.updateProductAvailability(product.id, !product.active);
      setStatusMessage(
        `${updated.name} is now ${updated.active ? 'active on the storefront' : 'inactive (hidden from shoppers)'}.`,
      );
      await fetchProducts();
    } catch (err) {
      setActionError(
        extractAdminError(err, `Could not update availability for ${product.name}.`),
      );
    } finally {
      setPendingToggleIds((prev) => prev.filter((id) => id !== product.id));
    }
  };

  const openDeleteDialog = (product: Product) => {
    setActionError(null);
    setStatusMessage(null);
    setPendingDelete(product);
    const dialog = deleteDialogRef.current;
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    }
  };

  const closeDeleteDialog = () => {
    const dialog = deleteDialogRef.current;
    if (dialog && dialog.open) {
      dialog.close('');
    }
    setPendingDelete(null);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || isDeleting) return;

    const target = pendingDelete;
    setIsDeleting(true);
    setActionError(null);
    setStatusMessage(null);

    try {
      await adminService.deleteProduct(target.id);
      closeDeleteDialog();
      setStatusMessage(
        `Removed "${target.name}" (${target.sku}) from storefront catalog while preserving order history.`,
      );
      await fetchProducts();
    } catch (err) {
      closeDeleteDialog();
      setActionError(
        extractAdminError(err, `Could not delete "${target.name}". Please try again.`),
      );
    } finally {
      setIsDeleting(false);
    }
  };

  if (loading && !productsPage) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <LoadingScreen message="Loading admin product catalog…" />
      </div>
    );
  }

  if (loadError && !productsPage) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div
          role="alert"
          className="mm-surface-card max-w-xl mx-auto px-6 py-10 text-center space-y-4"
        >
          <AlertCircle className="h-8 w-8 text-terracotta mx-auto" aria-hidden="true" />
          <h1 className="font-serif text-3xl font-semibold text-forest">
            Unable to load products
          </h1>
          <p className="text-sm sm:text-base text-forest/75">{loadError}</p>
          <button type="button" onClick={() => void fetchProducts()} className="mm-btn-primary">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const products = productsPage?.content ?? [];
  const totalPages = productsPage?.totalPages ?? 0;
  const hasFilters = Boolean(
    appliedQuery || categoryId || availabilityFilter !== 'all' || sort !== 'newest',
  );

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-forest/15">
        <div>
          <p className="mm-eyebrow">Catalog Operations</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-forest mt-1">
            Product Management
          </h1>
          <p className="mt-1 text-sm text-forest/75">
            {productsPage?.totalElements ?? 0}{' '}
            {productsPage?.totalElements === 1 ? 'product' : 'products'} in active database catalog
          </p>
        </div>

        <Link to="/admin/products/new" className="mm-btn-terracotta self-start sm:self-auto px-5 py-2.5 text-sm font-semibold">
          <Plus className="h-4 w-4" aria-hidden="true" />
          New product
        </Link>
      </header>

      {/* Filter Toolbar */}
      <div className="rounded-xl border border-forest/15 bg-sand/40 p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <form onSubmit={handleSearchSubmit} className="md:col-span-5 flex gap-2 items-end">
            <div className="flex-1">
              <label htmlFor={searchId} className="block mm-eyebrow text-[10px] mb-1">
                Search catalog
              </label>
              <div className="relative">
                <Search
                  className="h-4 w-4 text-forest/50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id={searchId}
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Name, SKU, or description…"
                  className="w-full min-h-[42px] rounded-xl border border-forest/20 bg-linen pl-9 pr-3 py-2 text-sm text-forest placeholder:text-forest/45 focus:border-forest focus:outline-none"
                />
              </div>
            </div>
            <button type="submit" className="mm-btn-primary px-4 py-2 text-xs sm:text-sm min-h-[42px]">
              Search
            </button>
          </form>

          <div className="md:col-span-3">
            <label htmlFor={categorySelectId} className="block mm-eyebrow text-[10px] mb-1">
              Category
            </label>
            <select
              id={categorySelectId}
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(0);
              }}
              className="w-full min-h-[42px] rounded-xl border border-forest/20 bg-linen px-3 py-2 text-sm text-forest focus:border-forest focus:outline-none"
            >
              <option value="">All categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor={availabilitySelectId} className="block mm-eyebrow text-[10px] mb-1">
              Availability
            </label>
            <select
              id={availabilitySelectId}
              value={availabilityFilter}
              onChange={(e) => {
                setAvailabilityFilter(e.target.value as 'all' | 'active' | 'inactive');
                setPage(0);
              }}
              className="w-full min-h-[42px] rounded-xl border border-forest/20 bg-linen px-3 py-2 text-sm text-forest focus:border-forest focus:outline-none"
            >
              <option value="all">All statuses</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor={sortSelectId} className="block mm-eyebrow text-[10px] mb-1">
              Sort order
            </label>
            <select
              id={sortSelectId}
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as NonNullable<AdminProductQueryParams['sort']>);
                setPage(0);
              }}
              className="w-full min-h-[42px] rounded-xl border border-forest/20 bg-linen px-3 py-2 text-sm text-forest focus:border-forest focus:outline-none"
            >
              <option value="newest">Newest first</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name: A to Z</option>
            </select>
          </div>
        </div>

        {hasFilters && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-medium text-forest underline underline-offset-4 hover:text-terracotta"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-sage/60 bg-sage/20 px-4 py-3 flex items-center gap-2.5 text-sm text-forest"
        >
          <CheckCircle2 className="h-4 w-4 text-forest shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {(actionError || loadError) && (
        <div
          role="alert"
          className="rounded-xl border border-terracotta/50 bg-terracotta/15 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-forest"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
            <span>{actionError || loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setActionError(null);
              void fetchProducts();
            }}
            className="text-xs font-semibold underline underline-offset-4 hover:text-terracotta"
          >
            Refresh
          </button>
        </div>
      )}

      {products.length === 0 ? (
        <div className="py-8">
          <EmptyState
            title={hasFilters ? 'No matching products' : 'No catalog products found'}
            description={
              hasFilters
                ? 'Try clearing your search or category/availability filters.'
                : 'Add your first product to populate the Morrow Market storefront.'
            }
            actionLabel={hasFilters ? 'Clear filters' : 'Add Product'}
            actionTo={hasFilters ? undefined : '/admin/products/new'}
            onAction={hasFilters ? handleResetFilters : undefined}
          />
        </div>
      ) : (
        <>
          <div
            tabIndex={0}
            role="region"
            aria-labelledby={tableCaptionId}
            className="mm-table-wrapper rounded-xl border border-forest/15 bg-sand/30 p-3 sm:p-5"
          >
            <table className="mm-admin-table text-sm">
              <caption id={tableCaptionId} className="sr-only">
                Administrative catalog products table
              </caption>
              <thead>
                <tr className="border-b border-forest/15 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-forest/70">
                  <th scope="col" className="py-3 pr-4">
                    Product
                  </th>
                  <th scope="col" className="py-3 px-3">
                    SKU
                  </th>
                  <th scope="col" className="py-3 px-3">
                    Category
                  </th>
                  <th scope="col" className="py-3 px-3">
                    Price
                  </th>
                  <th scope="col" className="py-3 px-3">
                    Stock
                  </th>
                  <th scope="col" className="py-3 px-3">
                    Availability
                  </th>
                  <th scope="col" className="py-3 pl-3 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-forest/10">
                {products.map((product) => {
                  const isToggling = pendingToggleIds.includes(product.id) || isDeleting;
                  const imageFailed = Boolean(failedImages[product.id]);

                  return (
                    <tr key={product.id} className="hover:bg-linen/60 transition-colors">
                      <th scope="row" className="py-3.5 pr-4 text-left font-medium text-forest">
                        <div className="flex items-center gap-3">
                          <div className="h-12 w-12 shrink-0 rounded-lg overflow-hidden border border-forest/15 bg-linen flex items-center justify-center">
                            {product.imageUrl && !imageFailed ? (
                              <img
                                src={product.imageUrl}
                                alt={product.name}
                                onError={() =>
                                  setFailedImages((prev) => ({ ...prev, [product.id]: true }))
                                }
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <ShoppingBag className="h-5 w-5 text-forest/35" aria-hidden="true" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-serif text-lg font-semibold text-forest leading-tight">
                              {product.name}
                            </p>
                            <p className="text-xs text-forest/60 truncate max-w-[26ch]">
                              /{product.slug}
                            </p>
                          </div>
                        </div>
                      </th>
                      <td data-label="SKU" className="py-3.5 px-3 font-mono text-xs text-forest/85">
                        {product.sku}
                      </td>
                      <td data-label="Category" className="py-3.5 px-3 text-forest/85">
                        {product.category.name}
                      </td>
                      <td
                        data-label="Price"
                        className="py-3.5 px-3 font-medium tabular-nums text-forest"
                      >
                        {formatCurrency(product.price)}
                      </td>
                      <td data-label="Stock" className="py-3.5 px-3 tabular-nums">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            product.stockQuantity === 0
                              ? 'border-terracotta/50 bg-terracotta/15 text-terracotta'
                              : 'border-forest/20 bg-linen text-forest'
                          }`}
                        >
                          {product.stockQuantity} units
                        </span>
                      </td>
                      <td data-label="Availability" className="py-3.5 px-3">
                        <button
                          type="button"
                          onClick={() => void handleToggleAvailability(product)}
                          disabled={isToggling}
                          aria-label={`${product.active ? 'Deactivate' : 'Activate'} ${product.name}`}
                          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                            product.active
                              ? 'border-sage/70 bg-sage/25 text-forest hover:bg-sage/40'
                              : 'border-terracotta/45 bg-terracotta/15 text-terracotta hover:bg-terracotta/25'
                          }`}
                        >
                          {isToggling
                            ? 'Updating…'
                            : product.active
                              ? 'Active'
                              : 'Inactive'}
                        </button>
                      </td>
                      <td data-label="Actions" className="py-3.5 pl-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/admin/products/${product.id}/edit`}
                            aria-label={`Edit ${product.name}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-forest/20 bg-linen px-2.5 py-1.5 text-xs font-medium text-forest hover:bg-sand/70 transition-colors"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => openDeleteDialog(product)}
                            disabled={isDeleting}
                            aria-label={`Delete ${product.name}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-terracotta/35 bg-linen px-2.5 py-1.5 text-xs font-medium text-terracotta hover:bg-terracotta/15 transition-colors disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Admin products pagination"
              className="flex flex-wrap items-center justify-between gap-4 pt-2"
            >
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={productsPage?.first || loading}
                className="mm-btn-secondary px-4 py-2 text-xs sm:text-sm"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </button>

              <p className="text-xs sm:text-sm text-forest/80">
                Page <span className="font-semibold">{(productsPage?.page ?? 0) + 1}</span> of{' '}
                <span className="font-semibold">{totalPages}</span>
              </p>

              <button
                type="button"
                onClick={() => setPage((p) => p + 1)}
                disabled={productsPage?.last || loading}
                className="mm-btn-secondary px-4 py-2 text-xs sm:text-sm"
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </nav>
          )}
        </>
      )}

      {/* Native <dialog> confirmation for soft delete */}
      <dialog
        ref={deleteDialogRef}
        aria-labelledby={deleteTitleId}
        aria-describedby={deleteDescId}
        onCancel={(e) => {
          if (isDeleting) {
            e.preventDefault();
          }
        }}
        onClose={() => {
          if (deleteDialogRef.current) {
            deleteDialogRef.current.returnValue = '';
          }
          setPendingDelete(null);
        }}
        className="w-full max-w-md rounded-2xl border border-forest/20 bg-linen p-6 sm:p-8 text-forest shadow-editorial"
      >
        {pendingDelete && (
          <div className="space-y-4">
            <h2 id={deleteTitleId} className="font-serif text-2xl sm:text-3xl font-semibold">
              Remove {pendingDelete.name}?
            </h2>
            <p id={deleteDescId} className="text-sm text-forest/80 leading-relaxed">
              This will soft-delete SKU <span className="font-semibold">{pendingDelete.sku}</span>,
              hiding it from the storefront and removing it from open shopping bags. Historical
              order snapshots will remain intact.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                autoFocus
                onClick={closeDeleteDialog}
                disabled={isDeleting}
                className="mm-btn-secondary px-5 py-2.5 text-sm"
              >
                Keep product
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={isDeleting}
                className="mm-btn-terracotta px-5 py-2.5 text-sm"
              >
                {isDeleting ? 'Removing…' : 'Yes, remove product'}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
