import { FormEvent, useCallback, useEffect, useId, useState } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  PackageX,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { adminService } from '../services/adminService';
import type { ApiErrorResponse } from '../types/api';
import type {
  AdminInventoryQueryParams,
  AdminInventoryResponse,
  InventoryItemResponse,
  InventoryStockStatus,
  UpdateStockRequest,
} from '../types/admin';
import type { Category } from '../types/product';
import { formatOrderDate } from '../utils/orderFormatting';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { EmptyState } from '../components/common/EmptyState';
import { AdminStockDialog } from '../components/admin/AdminStockDialog';

const INVENTORY_PAGE_SIZE = 20;

function extractAdminError(err: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorResponse>(err)) {
    return err.response?.data?.message || fallback;
  }
  return fallback;
}

function getStockBadge(status: InventoryStockStatus): { label: string; className: string } {
  switch (status) {
    case 'OUT_OF_STOCK':
      return {
        label: 'Out of stock',
        className: 'border-terracotta/55 bg-terracotta/20 text-terracotta',
      };
    case 'LOW_STOCK':
      return {
        label: 'Low stock',
        className: 'border-terracotta/45 bg-sand text-forest',
      };
    case 'IN_STOCK':
    default:
      return {
        label: 'In stock',
        className: 'border-sage/70 bg-sage/25 text-forest',
      };
  }
}

/**
 * Administrative inventory dashboard & stock update interface backed by
 * GET /api/v1/admin/inventory and PUT /api/v1/admin/products/{id}/stock.
 */
export function AdminInventoryPage() {
  const [inventory, setInventory] = useState<AdminInventoryResponse | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  // Note: GET /api/v1/admin/inventory does not take an `active` query param, so availability filters the current page client-side.
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(0);

  const [editingItem, setEditingItem] = useState<InventoryItemResponse | null>(null);
  const [stockSubmitting, setStockSubmitting] = useState(false);
  const [stockDialogError, setStockDialogError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const tableCaptionId = useId();
  const searchId = useId();
  const categorySelectId = useId();
  const stockSelectId = useId();
  const availabilitySelectId = useId();

  useEffect(() => {
    document.title = 'Inventory Management — Morrow Market Admin';
    return () => {
      document.title = 'Morrow Market — Find your everyday, beautifully.';
    };
  }, []);

  useEffect(() => {
    adminService
      .getAdminCategories()
      .then(setCategories)
      .catch(() => {
        // Optional category filter fallback
      });
  }, []);

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params: AdminInventoryQueryParams = {
        q: appliedQuery || undefined,
        categoryId: categoryId ? Number(categoryId) : undefined,
        lowStockOnly: stockFilter === 'low' ? true : undefined,
        outOfStockOnly: stockFilter === 'out' ? true : undefined,
        page,
        size: INVENTORY_PAGE_SIZE,
      };
      const data = await adminService.getInventory(params);
      setInventory(data);
    } catch (err) {
      setLoadError(extractAdminError(err, 'Unable to load inventory data right now.'));
    } finally {
      setLoading(false);
    }
  }, [appliedQuery, categoryId, stockFilter, page]);

  useEffect(() => {
    void fetchInventory();
  }, [fetchInventory]);

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(0);
    setAppliedQuery(searchInput.trim());
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedQuery('');
    setCategoryId('');
    setStockFilter('all');
    setAvailabilityFilter('all');
    setPage(0);
  };

  const handleUpdateStock = async (productId: number, payload: UpdateStockRequest) => {
    if (stockSubmitting) return;

    setStockSubmitting(true);
    setStockDialogError(null);
    setStatusMessage(null);

    try {
      const updated = await adminService.updateProductStock(productId, payload);
      setEditingItem(null);
      setStatusMessage(
        `Updated stock for "${updated.name}" (${updated.sku}) to ${updated.stockQuantity} units.`,
      );
      await fetchInventory();
    } catch (err) {
      setStockDialogError(
        extractAdminError(err, 'Could not update product stock. Review the value and try again.'),
      );
    } finally {
      setStockSubmitting(false);
    }
  };

  if (loading && !inventory) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <LoadingScreen message="Loading live inventory levels…" />
      </div>
    );
  }

  if (loadError && !inventory) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div
          role="alert"
          className="mm-surface-card max-w-xl mx-auto px-6 py-10 text-center space-y-4"
        >
          <AlertCircle className="h-8 w-8 text-terracotta mx-auto" aria-hidden="true" />
          <h1 className="font-serif text-3xl font-semibold text-forest">
            Unable to load inventory
          </h1>
          <p className="text-sm sm:text-base text-forest/75">{loadError}</p>
          <button type="button" onClick={() => void fetchInventory()} className="mm-btn-primary">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!inventory) {
    return null;
  }

  const rawItems = inventory.items.content;
  const displayedItems = rawItems.filter((item) => {
    if (availabilityFilter === 'active') return item.active;
    if (availabilityFilter === 'inactive') return !item.active;
    return true;
  });

  const hasFilters = Boolean(
    appliedQuery || categoryId || stockFilter !== 'all' || availabilityFilter !== 'all',
  );
  const totalPages = inventory.items.totalPages;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-forest/15">
        <div>
          <p className="mm-eyebrow">Stock Operations</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-forest mt-1">
            Inventory Management
          </h1>
          <p className="mt-1 text-sm text-forest/75">
            Concurrency-locked stock tracking using server threshold of ≤{' '}
            <span className="font-semibold">{inventory.lowStockThreshold} units</span> for
            low-stock alerts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchInventory()}
          disabled={loading}
          className="mm-btn-secondary self-start sm:self-auto px-4 py-2 text-xs sm:text-sm"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Refresh stock
        </button>
      </header>

      {/* Authoritative Inventory KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <article className="rounded-xl border border-forest/15 bg-sand/45 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-forest/70">
            <span className="mm-eyebrow text-[11px]">Catalog SKUs</span>
            <Boxes className="h-4 w-4 text-forest" aria-hidden="true" />
          </div>
          <p className="font-serif text-3xl font-semibold text-forest tabular-nums">
            {inventory.totalProducts}
          </p>
          <p className="text-xs text-forest/70">Active &amp; inactive catalog items</p>
        </article>

        <article className="rounded-xl border border-forest/15 bg-sand/45 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-forest/70">
            <span className="mm-eyebrow text-[11px]">Low-Stock SKUs</span>
            <AlertTriangle className="h-4 w-4 text-terracotta" aria-hidden="true" />
          </div>
          <p
            className={`font-serif text-3xl font-semibold tabular-nums ${
              inventory.lowStockProducts > 0 ? 'text-terracotta' : 'text-forest'
            }`}
          >
            {inventory.lowStockProducts}
          </p>
          <p className="text-xs text-forest/70">
            Between 1 and {inventory.lowStockThreshold} units
          </p>
        </article>

        <article className="rounded-xl border border-forest/15 bg-sand/45 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-forest/70">
            <span className="mm-eyebrow text-[11px]">Out-of-Stock SKUs</span>
            <PackageX className="h-4 w-4 text-terracotta" aria-hidden="true" />
          </div>
          <p
            className={`font-serif text-3xl font-semibold tabular-nums ${
              inventory.outOfStockProducts > 0 ? 'text-terracotta' : 'text-forest'
            }`}
          >
            {inventory.outOfStockProducts}
          </p>
          <p className="text-xs text-forest/70">0 units remaining</p>
        </article>

        <article className="rounded-xl border border-forest/15 bg-sand/45 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-forest/70">
            <span className="mm-eyebrow text-[11px]">Alert Threshold</span>
            <SlidersHorizontal className="h-4 w-4 text-forest" aria-hidden="true" />
          </div>
          <p className="font-serif text-3xl font-semibold text-forest tabular-nums">
            {inventory.lowStockThreshold}
          </p>
          <p className="text-xs text-forest/70">Server low-stock boundary</p>
        </article>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-forest/15 bg-sand/40 p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <form onSubmit={handleSearchSubmit} className="md:col-span-5 flex gap-2 items-end">
            <div className="flex-1">
              <label htmlFor={searchId} className="block mm-eyebrow text-[10px] mb-1">
                Search inventory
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
                  placeholder="Product name or SKU…"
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
            <label htmlFor={stockSelectId} className="block mm-eyebrow text-[10px] mb-1">
              Stock status
            </label>
            <select
              id={stockSelectId}
              value={stockFilter}
              onChange={(e) => {
                setStockFilter(e.target.value as 'all' | 'low' | 'out');
                setPage(0);
              }}
              className="w-full min-h-[42px] rounded-xl border border-forest/20 bg-linen px-3 py-2 text-sm text-forest focus:border-forest focus:outline-none"
            >
              <option value="all">All stock levels</option>
              <option value="low">Low stock only</option>
              <option value="out">Out of stock only</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor={availabilitySelectId} className="block mm-eyebrow text-[10px] mb-1">
              Availability
            </label>
            <select
              id={availabilitySelectId}
              value={availabilityFilter}
              onChange={(e) =>
                setAvailabilityFilter(e.target.value as 'all' | 'active' | 'inactive')
              }
              className="w-full min-h-[42px] rounded-xl border border-forest/20 bg-linen px-3 py-2 text-sm text-forest focus:border-forest focus:outline-none"
            >
              <option value="all">All statuses</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-forest/70">
          <span>
            {availabilityFilter !== 'all'
              ? 'Availability filter applies to loaded inventory items on this page.'
              : 'Sorted lowest stock first for rapid replenishment review.'}
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="font-medium text-forest underline underline-offset-4 hover:text-terracotta"
            >
              Reset filters
            </button>
          )}
        </div>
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

      {loadError && (
        <div
          role="alert"
          className="rounded-xl border border-terracotta/50 bg-terracotta/15 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-forest"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void fetchInventory()}
            className="text-xs font-semibold underline underline-offset-4 hover:text-terracotta"
          >
            Retry
          </button>
        </div>
      )}

      {displayedItems.length === 0 ? (
        <div className="py-8">
          <EmptyState
            title={hasFilters ? 'No matching inventory records' : 'No inventory records found'}
            description={
              hasFilters
                ? 'Try clearing your search or stock/category/availability filters.'
                : 'Catalog products will appear here once created.'
            }
            actionLabel={hasFilters ? 'Clear filters' : 'Refresh inventory'}
            onAction={hasFilters ? handleResetFilters : () => void fetchInventory()}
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
                Catalog inventory stock levels sorted ascending by stock quantity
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
                    Current Stock
                  </th>
                  <th scope="col" className="py-3 px-3">
                    Status
                  </th>
                  <th scope="col" className="py-3 pl-3 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-forest/10">
                {displayedItems.map((item) => {
                  const badge = getStockBadge(item.stockStatus);
                  return (
                    <tr key={item.productId} className="hover:bg-linen/60 transition-colors">
                      <th scope="row" className="py-3.5 pr-4 text-left font-medium text-forest">
                        <p className="font-serif text-lg font-semibold leading-tight">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-forest/60 mt-0.5">
                          Updated {formatOrderDate(item.updatedAt)}
                        </p>
                      </th>
                      <td data-label="SKU" className="py-3.5 px-3 font-mono text-xs text-forest/85">
                        {item.sku}
                      </td>
                      <td data-label="Category" className="py-3.5 px-3 text-forest/85">
                        {item.categoryName}
                      </td>
                      <td
                        data-label="Current Stock"
                        className="py-3.5 px-3 font-semibold tabular-nums text-forest"
                      >
                        {item.stockQuantity} units
                      </td>
                      <td data-label="Status" className="py-3.5 px-3">
                        <div className="inline-flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          {!item.active && (
                            <span className="inline-flex items-center rounded-full border border-forest/25 bg-linen px-2.5 py-0.5 text-[11px] font-medium text-forest/80">
                              Inactive product
                            </span>
                          )}
                        </div>
                      </td>
                      <td data-label="Action" className="py-3.5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setStockDialogError(null);
                            setStatusMessage(null);
                            setEditingItem(item);
                          }}
                          aria-label={`Update stock for ${item.name}`}
                          className="mm-btn-secondary px-3.5 py-1.5 text-xs"
                        >
                          Update stock
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Inventory pagination"
              className="flex flex-wrap items-center justify-between gap-4 pt-2"
            >
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={inventory.items.first || loading}
                className="mm-btn-secondary px-4 py-2 text-xs sm:text-sm"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </button>

              <p className="text-xs sm:text-sm text-forest/80">
                Page <span className="font-semibold">{inventory.items.page + 1}</span> of{' '}
                <span className="font-semibold">{totalPages}</span>
              </p>

              <button
                type="button"
                onClick={() => setPage((p) => p + 1)}
                disabled={inventory.items.last || loading}
                className="mm-btn-secondary px-4 py-2 text-xs sm:text-sm"
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </nav>
          )}
        </>
      )}

      <AdminStockDialog
        item={editingItem}
        submitting={stockSubmitting}
        serverError={stockDialogError}
        onSubmit={handleUpdateStock}
        onClose={() => {
          setEditingItem(null);
          setStockDialogError(null);
        }}
      />
    </section>
  );
}
