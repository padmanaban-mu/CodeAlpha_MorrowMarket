import { useCallback, useEffect, useId, useState } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  AlertTriangle,
  Boxes,
  Clock,
  IndianRupee,
  Package,
  RefreshCw,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { adminService } from '../services/adminService';
import type { ApiErrorResponse } from '../types/api';
import type { AdminDashboardResponse } from '../types/admin';
import type { OrderStatus } from '../types/order';
import { formatCurrency } from '../utils/formatCurrency';
import {
  formatOrderDate,
  formatPaymentMethodLabel,
  getOrderStatusBadgeClass,
  getPaymentStatusBadgeClass,
} from '../utils/orderFormatting';
import { LoadingScreen } from '../components/common/LoadingScreen';

const ORDERED_STATUSES: OrderStatus[] = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
];

function extractAdminError(err: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorResponse>(err)) {
    return err.response?.data?.message || fallback;
  }
  return fallback;
}

/**
 * Administrative store overview rendering live database metrics and recent orders from GET /api/v1/admin/dashboard.
 */
export function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState<AdminDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recentCaptionId = useId();

  useEffect(() => {
    document.title = 'Admin Dashboard — Morrow Market';
    return () => {
      document.title = 'Morrow Market — Find your everyday, beautifully.';
    };
  }, []);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await adminService.getDashboard();
      setDashboard(data);
    } catch (err) {
      setError(extractAdminError(err, 'Unable to load store metrics right now.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard(false);
  }, [loadDashboard]);

  if (loading && !dashboard) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <LoadingScreen message="Loading live store metrics…" />
      </div>
    );
  }

  if (error && !dashboard) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div
          role="alert"
          className="mm-surface-card max-w-xl mx-auto px-6 py-10 text-center space-y-4"
        >
          <AlertCircle className="h-8 w-8 text-terracotta mx-auto" aria-hidden="true" />
          <h1 className="font-serif text-3xl font-semibold text-forest">
            Unable to load admin dashboard
          </h1>
          <p className="text-sm sm:text-base text-forest/75">{error}</p>
          <button
            type="button"
            onClick={() => void loadDashboard(false)}
            className="mm-btn-primary"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!dashboard) {
    return null;
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-forest/15">
        <div>
          <p className="mm-eyebrow">Store Operations</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-forest mt-1">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-forest/75">
            Live catalog, inventory health, customer, and order fulfillment figures.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadDashboard(true)}
          disabled={refreshing}
          className="mm-btn-secondary self-start sm:self-auto px-4 py-2 text-xs sm:text-sm"
        >
          <RefreshCw
            className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          {refreshing ? 'Refreshing…' : 'Refresh metrics'}
        </button>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-terracotta/50 bg-terracotta/15 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-forest"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard(true)}
            className="text-xs font-semibold underline underline-offset-4 hover:text-terracotta"
          >
            Retry
          </button>
        </div>
      )}

      {/* Executive KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <article className="rounded-xl border border-forest/15 bg-sand/45 p-5 space-y-2">
          <div className="flex items-center justify-between text-forest/70">
            <span className="mm-eyebrow text-[11px]">Total Revenue</span>
            <IndianRupee className="h-4 w-4 text-terracotta" aria-hidden="true" />
          </div>
          <p className="font-serif text-3xl font-semibold text-forest tabular-nums">
            {formatCurrency(dashboard.totalRevenue)}
          </p>
          <p className="text-xs text-forest/70">Excludes cancelled orders</p>
        </article>

        <article className="rounded-xl border border-forest/15 bg-sand/45 p-5 space-y-2">
          <div className="flex items-center justify-between text-forest/70">
            <span className="mm-eyebrow text-[11px]">Awaiting Processing</span>
            <Clock className="h-4 w-4 text-terracotta" aria-hidden="true" />
          </div>
          <p className="font-serif text-3xl font-semibold text-forest tabular-nums">
            {dashboard.ordersAwaitingProcessing}
          </p>
          <p className="text-xs text-forest/70">
            Out of {dashboard.totalOrders} total{' '}
            {dashboard.totalOrders === 1 ? 'order' : 'orders'}
          </p>
        </article>

        <article className="rounded-xl border border-forest/15 bg-sand/45 p-5 space-y-2">
          <div className="flex items-center justify-between text-forest/70">
            <span className="mm-eyebrow text-[11px]">Active Products</span>
            <ShoppingBag className="h-4 w-4 text-forest" aria-hidden="true" />
          </div>
          <p className="font-serif text-3xl font-semibold text-forest tabular-nums">
            {dashboard.activeProducts}
          </p>
          <p className="text-xs text-forest/70">
            Of {dashboard.totalProducts} total products
          </p>
        </article>

        <article className="rounded-xl border border-forest/15 bg-sand/45 p-5 space-y-2">
          <div className="flex items-center justify-between text-forest/70">
            <span className="mm-eyebrow text-[11px]">Registered Customers</span>
            <Users className="h-4 w-4 text-forest" aria-hidden="true" />
          </div>
          <p className="font-serif text-3xl font-semibold text-forest tabular-nums">
            {dashboard.totalCustomers}
          </p>
          <p className="text-xs text-forest/70">Customer role accounts</p>
        </article>
      </div>

      {/* Inventory Health & Order Status Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 rounded-xl border border-forest/15 bg-linen p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-forest/10 pb-3">
            <div className="flex items-center gap-2">
              <Boxes className="h-4 w-4 text-terracotta" aria-hidden="true" />
              <h2 className="font-serif text-2xl font-semibold text-forest">
                Catalog &amp; Inventory Health
              </h2>
            </div>
            <span className="text-[11px] font-medium text-forest/70">
              Low-stock ≤ {dashboard.lowStockThreshold}
            </span>
          </div>

          <dl className="divide-y divide-forest/10 text-sm">
            <div className="py-2.5 flex items-center justify-between">
              <dt className="text-forest/80">Total Catalog Products</dt>
              <dd className="font-semibold tabular-nums text-forest">{dashboard.totalProducts}</dd>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <dt className="text-forest/80">Active Storefront Products</dt>
              <dd className="font-semibold tabular-nums text-forest">{dashboard.activeProducts}</dd>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <dt className="flex items-center gap-1.5 text-forest/80">
                <AlertTriangle
                  className={`h-3.5 w-3.5 ${
                    dashboard.lowStockProducts > 0 ? 'text-terracotta' : 'text-sage'
                  }`}
                  aria-hidden="true"
                />
                <span>Low-Stock Products (1–{dashboard.lowStockThreshold})</span>
              </dt>
              <dd
                className={`font-semibold tabular-nums ${
                  dashboard.lowStockProducts > 0 ? 'text-terracotta' : 'text-forest'
                }`}
              >
                {dashboard.lowStockProducts}
              </dd>
            </div>
            <div className="pt-2.5 flex items-center justify-between">
              <dt className="flex items-center gap-1.5 text-forest/80">
                <Package
                  className={`h-3.5 w-3.5 ${
                    dashboard.outOfStockProducts > 0 ? 'text-terracotta' : 'text-sage'
                  }`}
                  aria-hidden="true"
                />
                <span>Out-of-Stock Products (0 units)</span>
              </dt>
              <dd
                className={`font-semibold tabular-nums ${
                  dashboard.outOfStockProducts > 0 ? 'text-terracotta' : 'text-forest'
                }`}
              >
                {dashboard.outOfStockProducts}
              </dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-forest/15 bg-linen p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-forest/10 pb-3">
            <h2 className="font-serif text-2xl font-semibold text-forest">
              Order Status Breakdown
            </h2>
            <span className="text-xs text-forest/70 tabular-nums">
              {dashboard.totalOrders} total
            </span>
          </div>

          <ul className="space-y-3">
            {ORDERED_STATUSES.map((statusKey) => {
              const count = dashboard.ordersByStatus?.[statusKey] ?? 0;
              const pct =
                dashboard.totalOrders > 0
                  ? Math.round((count / dashboard.totalOrders) * 100)
                  : 0;

              return (
                <li key={statusKey} className="space-y-1">
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${getOrderStatusBadgeClass(statusKey)}`}
                    >
                      {statusKey}
                    </span>
                    <span className="font-medium tabular-nums text-forest">
                      {count} <span className="text-forest/60">({pct}%)</span>
                    </span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="h-1.5 w-full rounded-full bg-sand/70 overflow-hidden"
                  >
                    <div
                      className={`h-full rounded-full ${
                        statusKey === 'CANCELLED' ? 'bg-terracotta' : 'bg-forest'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Recent Orders Ledger */}
      <div className="rounded-xl border border-forest/15 bg-sand/35 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="mm-eyebrow text-[11px]">Latest Activity</p>
            <h2 className="font-serif text-2xl font-semibold text-forest">Recent Orders</h2>
          </div>
          <span className="text-xs text-forest/70">
            Showing latest {dashboard.recentOrders.length}{' '}
            {dashboard.recentOrders.length === 1 ? 'order' : 'orders'}
          </span>
        </div>

        {dashboard.recentOrders.length === 0 ? (
          <div className="rounded-xl border border-forest/10 bg-linen px-6 py-10 text-center">
            <p className="font-serif text-xl font-semibold text-forest">No orders placed yet</p>
            <p className="mt-1 text-sm text-forest/75">
              Completed customer checkouts will appear here automatically.
            </p>
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby={recentCaptionId}
            className="mm-table-wrapper"
          >
            <table className="mm-admin-table text-sm">
              <caption id={recentCaptionId} className="sr-only">
                Recent customer orders sorted newest first
              </caption>
              <thead>
                <tr className="border-b border-forest/15 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-forest/70">
                  <th scope="col" className="py-3 pr-4">
                    Order
                  </th>
                  <th scope="col" className="py-3 px-4">
                    Customer
                  </th>
                  <th scope="col" className="py-3 px-4">
                    Status
                  </th>
                  <th scope="col" className="py-3 px-4">
                    Payment
                  </th>
                  <th scope="col" className="py-3 px-4">
                    Placed
                  </th>
                  <th scope="col" className="py-3 pl-4 text-right">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-forest/10">
                {dashboard.recentOrders.map((order) => (
                  <tr key={order.id} className="bg-transparent hover:bg-linen/60 transition-colors">
                    <th scope="row" className="py-3.5 pr-4 text-left font-medium text-forest">
                      <span className="font-serif text-base font-semibold">
                        {order.orderNumber}
                      </span>
                    </th>
                    <td data-label="Customer" className="py-3.5 px-4 text-forest">
                      <div className="font-medium">{order.customerName}</div>
                      <div className="text-xs text-forest/70 break-all">{order.customerEmail}</div>
                    </td>
                    <td data-label="Status" className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getOrderStatusBadgeClass(order.status)}`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td data-label="Payment" className="py-3.5 px-4">
                      <div className="text-xs font-medium text-forest">
                        {formatPaymentMethodLabel(order.paymentMethod)}
                      </div>
                      <span
                        className={`mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${getPaymentStatusBadgeClass(order.paymentStatus)}`}
                      >
                        {order.paymentStatus}
                      </span>
                    </td>
                    <td data-label="Placed" className="py-3.5 px-4 text-xs text-forest/80">
                      {formatOrderDate(order.createdAt)}
                    </td>
                    <td
                      data-label="Total"
                      className="py-3.5 pl-4 text-right font-serif text-lg font-semibold text-forest tabular-nums"
                    >
                      {formatCurrency(order.totalAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
