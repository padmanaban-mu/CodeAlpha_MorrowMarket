import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { AlertCircle, ArrowRight, ChevronLeft, ChevronRight, Package } from 'lucide-react';
import { orderService } from '../services/orderService';
import type { ApiErrorResponse, PagedResponse } from '../types/api';
import type { OrderResponse } from '../types/order';
import { formatCurrency } from '../utils/formatCurrency';
import {
  formatOrderDate,
  formatPaymentMethodLabel,
  getOrderStatusBadgeClass,
  getPaymentStatusBadgeClass,
} from '../utils/orderFormatting';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { EmptyState } from '../components/common/EmptyState';

const ORDERS_PAGE_SIZE = 10;

function extractOrderError(err: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorResponse>(err)) {
    return err.response?.data?.message || fallback;
  }
  return fallback;
}

/**
 * Authenticated customer order history page with backend pagination and links to receipts.
 */
export function OrdersPage() {
  const [page, setPage] = useState(0);
  const [orderPage, setOrderPage] = useState<PagedResponse<OrderResponse> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Order History — Morrow Market';
    return () => {
      document.title = 'Morrow Market — Find your everyday, beautifully.';
    };
  }, []);

  const fetchOrders = useCallback(async (targetPage: number) => {
    setLoading(true);
    setError(null);
    try {
      const data = await orderService.getOrders(targetPage, ORDERS_PAGE_SIZE);
      setOrderPage(data);
    } catch (err) {
      setError(extractOrderError(err, 'Unable to load your order history right now.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchOrders(page);
  }, [fetchOrders, page]);

  if (loading && !orderPage) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <LoadingScreen message="Gathering your order history…" />
      </div>
    );
  }

  if (error && !orderPage) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div
          role="alert"
          className="mm-surface-card max-w-xl mx-auto px-6 py-10 text-center space-y-4"
        >
          <AlertCircle className="h-8 w-8 text-terracotta mx-auto" aria-hidden="true" />
          <h1 className="font-serif text-3xl font-semibold text-forest">
            Unable to load order history
          </h1>
          <p className="text-sm sm:text-base text-forest/75">{error}</p>
          <button type="button" onClick={() => void fetchOrders(page)} className="mm-btn-primary">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const orders = orderPage?.content ?? [];
  const totalPages = orderPage?.totalPages ?? 0;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <nav aria-label="Breadcrumb" className="mm-breadcrumb">
        <ol>
          <li>
            <Link to="/" className="hover:text-forest transition-colors">
              Home
            </Link>
          </li>
          <li>
            <Link to="/account" className="hover:text-forest transition-colors">
              My Account
            </Link>
          </li>
          <li aria-current="page" className="text-forest font-medium">
            Order History
          </li>
        </ol>
      </nav>

      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-forest/15">
        <div>
          <p className="mm-eyebrow">Your Receipts</p>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-forest mt-1">
            Order History
          </h1>
          {orderPage && orderPage.totalElements > 0 && (
            <p className="mt-1.5 text-sm text-forest/75">
              {orderPage.totalElements} {orderPage.totalElements === 1 ? 'order' : 'orders'} placed
            </p>
          )}
        </div>

        <Link to="/account" className="mm-btn-secondary self-start sm:self-auto px-5 py-2.5 text-sm">
          Account &amp; Addresses
        </Link>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-terracotta/50 bg-terracotta/15 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-forest"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void fetchOrders(page)}
            className="text-xs font-semibold underline underline-offset-4 hover:text-terracotta"
          >
            Retry
          </button>
        </div>
      )}

      {orders.length === 0 ? (
        <div className="py-10 sm:py-14">
          <EmptyState
            title="You have not placed any orders yet"
            description="When you complete a Morrow Market checkout, your order receipts and delivery updates will appear here."
            actionLabel="Browse the collection"
            actionTo="/products"
          />
        </div>
      ) : (
        <>
          <ul className="space-y-4">
            {orders.map((order) => {
              const totalPieces = order.items.reduce((sum, item) => sum + item.quantity, 0);
              return (
                <li
                  key={order.id}
                  className="rounded-2xl border border-forest/15 bg-sand/35 p-5 sm:p-6 transition-colors hover:border-forest/30"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Package className="h-4 w-4 text-terracotta shrink-0" aria-hidden="true" />
                        <h2 className="font-serif text-2xl font-semibold text-forest">
                          <Link
                            to={`/orders/${order.id}`}
                            className="hover:text-terracotta transition-colors"
                          >
                            {order.orderNumber}
                          </Link>
                        </h2>
                        <span
                          className={`rounded-full border px-3 py-0.5 text-xs font-medium ${getOrderStatusBadgeClass(order.status)}`}
                        >
                          {order.status}
                        </span>
                        <span
                          className={`rounded-full border px-3 py-0.5 text-xs font-medium ${getPaymentStatusBadgeClass(order.paymentStatus)}`}
                        >
                          Payment: {order.paymentStatus}
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm text-forest/75">
                        Placed {formatOrderDate(order.createdAt)} ·{' '}
                        {formatPaymentMethodLabel(order.paymentMethod)} · {totalPieces}{' '}
                        {totalPieces === 1 ? 'item' : 'items'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between md:justify-end gap-4 pt-3 md:pt-0 border-t md:border-t-0 border-forest/10">
                      <div className="md:text-right">
                        <p className="mm-eyebrow text-[10px]">Total</p>
                        <p className="font-serif text-2xl font-semibold text-forest tabular-nums">
                          {formatCurrency(order.totalAmount)}
                        </p>
                      </div>

                      <Link
                        to={`/orders/${order.id}`}
                        className="mm-btn-primary px-5 py-2.5 text-xs sm:text-sm"
                      >
                        View details
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {totalPages > 1 && (
            <nav
              aria-label="Orders pagination"
              className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-forest/15"
            >
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={orderPage?.first || loading}
                className="mm-btn-secondary px-4 py-2 text-xs sm:text-sm"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </button>

              <p className="text-xs sm:text-sm text-forest/80">
                Page <span className="font-semibold">{(orderPage?.page ?? 0) + 1}</span> of{' '}
                <span className="font-semibold">{totalPages}</span>
              </p>

              <button
                type="button"
                onClick={() => setPage((p) => p + 1)}
                disabled={orderPage?.last || loading}
                className="mm-btn-secondary px-4 py-2 text-xs sm:text-sm"
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
