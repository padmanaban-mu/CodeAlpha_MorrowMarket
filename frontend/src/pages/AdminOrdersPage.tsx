import { FormEvent, useCallback, useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
} from 'lucide-react';
import { adminService } from '../services/adminService';
import type { ApiErrorResponse, PagedResponse } from '../types/api';
import type { AdminOrderQueryParams, AdminOrderSummary } from '../types/admin';
import type { OrderStatus } from '../types/order';
import { formatCurrency } from '../utils/formatCurrency';
import {
  formatOrderDate,
  formatPaymentMethodLabel,
  getOrderStatusBadgeClass,
  getPaymentStatusBadgeClass,
} from '../utils/orderFormatting';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { EmptyState } from '../components/common/EmptyState';

const ORDER_PAGE_SIZE = 12;

const ORDER_STATUS_OPTIONS: Array<{ value: '' | OrderStatus; label: string }> = [
  { value: '', label: 'All statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

function extractAdminError(err: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorResponse>(err)) {
    return err.response?.data?.message || fallback;
  }
  return fallback;
}

/**
 * Administrative order management directory backed by GET /api/v1/admin/orders.
 */
export function AdminOrdersPage() {
  const [ordersPage, setOrdersPage] = useState<PagedResponse<AdminOrderSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | OrderStatus>('');
  const [page, setPage] = useState(0);

  const searchInputId = useId();
  const statusSelectId = useId();
  const tableCaptionId = useId();

  useEffect(() => {
    document.title = 'Order Management — Morrow Market Admin';
    return () => {
      document.title = 'Morrow Market — Find your everyday, beautifully.';
    };
  }, []);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params: AdminOrderQueryParams = {
        page,
        size: ORDER_PAGE_SIZE,
      };
      if (appliedQuery.trim()) {
        params.q = appliedQuery.trim();
      }
      if (statusFilter) {
        params.status = statusFilter;
      }

      const data = await adminService.getOrders(params);
      setOrdersPage(data);
    } catch (err) {
      setLoadError(extractAdminError(err, 'Unable to load customer orders right now.'));
    } finally {
      setLoading(false);
    }
  }, [appliedQuery, page, statusFilter]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPage(0);
    setAppliedQuery(searchInput.trim());
  };

  const handleStatusChange = (nextValue: '' | OrderStatus) => {
    setPage(0);
    setStatusFilter(nextValue);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedQuery('');
    setStatusFilter('');
    setPage(0);
  };

  const hasActiveFilters = Boolean(appliedQuery || statusFilter);
  const orders = ordersPage?.content ?? [];
  const totalPages = Math.max(ordersPage?.totalPages ?? 1, 1);

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-4 border-b border-forest/15 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="mm-eyebrow mb-2">Order Operations</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-forest">
            Customer Orders
          </h1>
          <p className="mt-2 max-w-2xl text-sm sm:text-base text-forest/75">
            Review placed customer orders, inspect historical line snapshots, and advance validated
            fulfillment statuses.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadOrders()}
          disabled={loading}
          className="mm-btn-secondary self-start lg:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Refresh orders
        </button>
      </section>

      <section
        aria-label="Filter customer orders"
        className="mm-surface-card p-5 sm:p-6 space-y-4"
      >
        <form
          onSubmit={handleSearchSubmit}
          className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end"
        >
          <div className="md:col-span-6">
            <label
              htmlFor={searchInputId}
              className="block text-xs font-semibold uppercase tracking-[0.14em] text-forest/75 mb-1.5"
            >
              Search orders
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-forest/50"
                aria-hidden="true"
              />
              <input
                id={searchInputId}
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Order #, customer name, or email…"
                className="w-full rounded-xl border border-forest/20 bg-linen pl-10 pr-4 py-2.5 text-sm text-forest placeholder:text-forest/45 focus:border-forest focus:outline-none"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor={statusSelectId}
              className="block text-xs font-semibold uppercase tracking-[0.14em] text-forest/75 mb-1.5"
            >
              Order status
            </label>
            <select
              id={statusSelectId}
              value={statusFilter}
              onChange={(e) => handleStatusChange(e.target.value as '' | OrderStatus)}
              className="w-full rounded-xl border border-forest/20 bg-linen px-3.5 py-2.5 text-sm text-forest focus:border-forest focus:outline-none"
            >
              {ORDER_STATUS_OPTIONS.map((opt) => (
                <option key={opt.label} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 md:col-span-3 md:justify-end">
            <button type="submit" className="mm-btn-primary !px-5 !py-2.5">
              Apply
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mm-btn-secondary !px-4 !py-2.5"
              >
                Reset
              </button>
            )}
          </div>
        </form>
      </section>

      {loadError && (
        <div
          role="alert"
          className="rounded-2xl border border-terracotta/45 bg-terracotta/10 p-5 text-forest flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h2 className="font-serif text-lg font-semibold text-forest">
                Could not load orders
              </h2>
              <p className="text-sm text-forest/80 mt-0.5">{loadError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadOrders()}
            className="mm-btn-secondary self-start sm:self-auto"
          >
            Retry
          </button>
        </div>
      )}

      {loading && !ordersPage && !loadError && (
        <LoadingScreen message="Loading customer orders…" />
      )}

      {!loading && !loadError && orders.length === 0 && (
        <div className="mm-surface-card p-6 sm:p-10">
          <EmptyState
            title={hasActiveFilters ? 'No matching orders found' : 'No customer orders yet'}
            description={
              hasActiveFilters
                ? 'Try clearing your search query or switching the order status filter.'
                : 'Orders placed by Morrow Market customers will appear here once submitted.'
            }
          />
          {hasActiveFilters && (
            <div className="mt-4 flex justify-center">
              <button type="button" onClick={handleResetFilters} className="mm-btn-secondary">
                Clear all filters
              </button>
            </div>
          )}
        </div>
      )}

      {ordersPage && orders.length > 0 && (
        <section aria-labelledby={tableCaptionId} className="mm-surface-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-forest/15 px-5 py-4 sm:px-6">
            <h2 id={tableCaptionId} className="font-serif text-2xl font-semibold text-forest">
              Orders ({ordersPage.totalElements})
            </h2>
            <span className="text-xs text-forest/70">
              Page {ordersPage.page + 1} of {totalPages}
            </span>
          </div>

          <div className="mm-table-wrapper p-4 sm:p-0">
            <table className="mm-admin-table text-left text-sm">
              <thead className="border-b border-forest/15 bg-sand/60 text-xs font-semibold uppercase tracking-[0.12em] text-forest/75">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Order
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Customer
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Payment
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-right">
                    Total
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-forest/10 bg-linen/80">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-sand/30 transition-colors">
                    <th scope="row" className="px-5 py-4 font-normal align-top">
                      <Link
                        to={`/admin/orders/${order.id}`}
                        className="font-semibold text-forest underline decoration-forest/30 underline-offset-4 hover:decoration-terracotta"
                      >
                        {order.orderNumber}
                      </Link>
                      <p className="mt-1 text-xs text-forest/70">
                        {formatOrderDate(order.createdAt)}
                      </p>
                    </th>

                    <td data-label="Customer" className="px-4 py-4 align-top">
                      <p className="font-medium text-forest">{order.customerName}</p>
                      <p className="text-xs text-forest/70 break-all">{order.customerEmail}</p>
                    </td>

                    <td data-label="Order Status" className="px-4 py-4 align-top">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getOrderStatusBadgeClass(order.status)}`}
                      >
                        {order.status}
                      </span>
                    </td>

                    <td data-label="Payment" className="px-4 py-4 align-top">
                      <p className="text-xs font-medium text-forest">
                        {formatPaymentMethodLabel(order.paymentMethod)}
                      </p>
                      <span
                        className={`mt-1 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getPaymentStatusBadgeClass(order.paymentStatus)}`}
                      >
                        {order.paymentStatus}
                      </span>
                    </td>

                    <td
                      data-label="Total"
                      className="px-4 py-4 align-top font-semibold text-forest md:text-right"
                    >
                      {formatCurrency(order.totalAmount)}
                    </td>

                    <td data-label="Action" className="px-5 py-4 align-top md:text-right">
                      <Link
                        to={`/admin/orders/${order.id}`}
                        className="mm-btn-secondary !px-3.5 !py-1.5 !text-xs"
                      >
                        View details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-forest/15 px-5 py-4 sm:px-6">
              <p className="text-xs text-forest/75">
                Showing page {ordersPage.page + 1} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={ordersPage.first || loading}
                  onClick={() => setPage((prev) => Math.max(0, prev - 1))}
                  className="mm-btn-secondary !px-3.5 !py-1.5 !text-xs"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={ordersPage.last || loading}
                  onClick={() => setPage((prev) => prev + 1)}
                  className="mm-btn-secondary !px-3.5 !py-1.5 !text-xs"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
