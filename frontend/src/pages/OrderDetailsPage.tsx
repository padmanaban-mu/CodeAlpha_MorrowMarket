import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  MapPin,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { orderService } from '../services/orderService';
import type { ApiErrorResponse } from '../types/api';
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

function extractApiError(err: unknown, fallback: string): { message: string; status?: number } {
  if (axios.isAxiosError<ApiErrorResponse>(err)) {
    return {
      message: err.response?.data?.message || fallback,
      status: err.response?.status,
    };
  }
  return { message: fallback };
}

/**
 * Customer order details page presenting historical receipt snapshots and PENDING cancellation.
 */
export function OrderDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const numericId = Number(id);
  const validId = Boolean(id && Number.isInteger(numericId) && numericId > 0);

  const [order, setOrder] = useState<OrderResponse | null>(null);
  const [loading, setLoading] = useState(validId);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | undefined>(undefined);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelStatusMsg, setCancelStatusMsg] = useState<string | null>(null);

  const cancelDialogRef = useRef<HTMLDialogElement>(null);
  const cancelTitleId = useId();
  const cancelDescId = useId();

  useEffect(() => {
    document.title = order
      ? `Order ${order.orderNumber} — Morrow Market`
      : 'Order Details — Morrow Market';
    return () => {
      document.title = 'Morrow Market — Find your everyday, beautifully.';
    };
  }, [order]);

  const loadOrder = useCallback(async () => {
    if (!validId) return;
    setLoading(true);
    setError(null);
    setErrorStatus(undefined);
    try {
      const data = await orderService.getOrderById(numericId);
      setOrder(data);
    } catch (err) {
      const parsed = extractApiError(err, 'Unable to load order details right now.');
      setError(parsed.message);
      setErrorStatus(parsed.status);
    } finally {
      setLoading(false);
    }
  }, [numericId, validId]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  const openCancelDialog = () => {
    setCancelError(null);
    setCancelStatusMsg(null);
    setConfirmOpen(true);
    const dialog = cancelDialogRef.current;
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    }
  };

  const closeCancelDialog = () => {
    const dialog = cancelDialogRef.current;
    if (dialog && dialog.open) {
      dialog.close('');
    }
    setConfirmOpen(false);
  };

  const handleConfirmCancel = async () => {
    if (!order || isCancelling) return;

    setIsCancelling(true);
    setCancelError(null);
    setCancelStatusMsg(null);

    try {
      const updated = await orderService.cancelOrder(order.id);
      setOrder(updated);
      closeCancelDialog();
      setCancelStatusMsg(
        updated.paymentStatus === 'REFUNDED'
          ? `Order ${updated.orderNumber} has been cancelled. Ordered stock was restored and your simulated payment is marked REFUNDED.`
          : `Order ${updated.orderNumber} has been cancelled and ordered stock has been restored.`,
      );
    } catch (err) {
      closeCancelDialog();
      const parsed = extractApiError(
        err,
        'This order could not be cancelled. Please check its current status.',
      );
      setCancelError(parsed.message);
    } finally {
      setIsCancelling(false);
    }
  };

  if (!validId) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <EmptyState
          title="Order not found"
          description="The requested order identifier is not valid."
          actionLabel="Back to Order History"
          actionTo="/orders"
        />
      </div>
    );
  }

  if (loading && !order) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <LoadingScreen message="Loading your order receipt…" />
      </div>
    );
  }

  if (error && !order) {
    if (errorStatus === 404 || errorStatus === 403) {
      return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <EmptyState
            title="Order unavailable"
            description={error}
            actionLabel="Back to Order History"
            actionTo="/orders"
          />
        </div>
      );
    }

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div
          role="alert"
          className="mm-surface-card max-w-xl mx-auto px-6 py-10 text-center space-y-4"
        >
          <AlertCircle className="h-8 w-8 text-terracotta mx-auto" aria-hidden="true" />
          <h1 className="font-serif text-3xl font-semibold text-forest">
            Unable to load order details
          </h1>
          <p className="text-sm sm:text-base text-forest/75">{error}</p>
          <button type="button" onClick={() => void loadOrder()} className="mm-btn-primary">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!order) {
    return null;
  }

  const canCancel = order.status === 'PENDING';

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <nav aria-label="Breadcrumb" className="mm-breadcrumb">
        <ol>
          <li>
            <Link to="/" className="hover:text-forest transition-colors">
              Home
            </Link>
          </li>
          <li>
            <Link to="/orders" className="hover:text-forest transition-colors">
              Order History
            </Link>
          </li>
          <li aria-current="page" className="text-forest font-medium">
            {order.orderNumber}
          </li>
        </ol>
      </nav>

      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-forest/15">
        <div className="space-y-2">
          <p className="mm-eyebrow">Historical Receipt</p>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-forest">
            Order #{order.orderNumber}
          </h1>
          <p className="text-sm text-forest/75">
            Placed on {formatOrderDate(order.createdAt)} · Last updated{' '}
            {formatOrderDate(order.updatedAt)}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-medium">
            <span
              className={`rounded-full border px-3 py-1 ${getOrderStatusBadgeClass(order.status)}`}
            >
              Order status: {order.status}
            </span>
            <span
              className={`rounded-full border px-3 py-1 ${getPaymentStatusBadgeClass(order.paymentStatus)}`}
            >
              Payment status: {order.paymentStatus}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {canCancel && (
            <button
              type="button"
              onClick={openCancelDialog}
              disabled={isCancelling}
              className="mm-btn-secondary border-terracotta/45 text-terracotta hover:bg-terracotta/15 px-5 py-2.5 text-sm"
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              Cancel order
            </button>
          )}
          <Link to="/orders" className="mm-btn-secondary px-5 py-2.5 text-sm">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All Orders
          </Link>
        </div>
      </header>

      {cancelStatusMsg && (
        <div
          role="status"
          className="rounded-2xl border border-sage/60 bg-sage/20 px-5 py-3.5 flex items-start gap-2.5 text-sm text-forest"
        >
          <CheckCircle2 className="h-4 w-4 text-forest shrink-0 mt-0.5" aria-hidden="true" />
          <span>{cancelStatusMsg}</span>
        </div>
      )}

      {cancelError && (
        <div
          role="alert"
          className="rounded-2xl border border-terracotta/50 bg-terracotta/15 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm text-forest"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
            <span>{cancelError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setCancelError(null);
              void loadOrder();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold underline underline-offset-4 hover:text-terracotta"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh order
          </button>
        </div>
      )}

      {!canCancel && order.status !== 'CANCELLED' && (
        <p className="text-xs text-forest/70">
          Cancellation is permitted only while an order status is <span className="font-semibold">PENDING</span>.
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Historical Line Items Snapshot */}
        <div className="lg:col-span-7 rounded-2xl border border-forest/15 bg-sand/35 p-6 space-y-5">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-forest">
            Items Purchased
          </h2>

          <ul className="divide-y divide-forest/15">
            {order.items.map((item) => (
              <li key={item.id} className="py-4 first:pt-0 last:pb-0 flex justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <p className="font-serif text-xl font-semibold text-forest">
                    {item.productName}
                  </p>
                  <p className="text-xs sm:text-sm text-forest/75">
                    SKU: {item.productSku} · Qty {item.quantity} ×{' '}
                    <span className="tabular-nums">{formatCurrency(item.unitPrice)}</span>
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="mm-eyebrow text-[10px]">Line Total</p>
                  <p className="font-serif text-xl font-semibold text-forest tabular-nums">
                    {formatCurrency(item.lineTotal)}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          {order.notes && (
            <div className="pt-4 border-t border-forest/15 text-sm text-forest/85">
              <p className="mm-eyebrow text-[11px] mb-1">Delivery Notes</p>
              <p>{order.notes}</p>
            </div>
          )}
        </div>

        {/* Shipping Snapshot, Payment Info, & Totals */}
        <aside className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-forest/15 bg-linen p-6 space-y-3">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-terracotta" aria-hidden="true" />
              <h2 className="font-serif text-2xl font-semibold text-forest">Shipping Snapshot</h2>
            </div>
            <div className="text-sm text-forest/85 space-y-0.5">
              <p className="font-semibold text-forest">{order.shippingAddress.recipientName}</p>
              <p>{order.shippingAddress.phone}</p>
              <p>{order.shippingAddress.streetLine1}</p>
              {order.shippingAddress.streetLine2 && <p>{order.shippingAddress.streetLine2}</p>}
              <p>
                {order.shippingAddress.city}, {order.shippingAddress.state}{' '}
                {order.shippingAddress.postalCode}
              </p>
              <p>{order.shippingAddress.country}</p>
            </div>
          </div>

          <div className="rounded-2xl border border-forest/15 bg-linen p-6 space-y-2">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-terracotta" aria-hidden="true" />
              <h2 className="font-serif text-2xl font-semibold text-forest">Payment</h2>
            </div>
            <p className="text-sm font-medium text-forest">
              {formatPaymentMethodLabel(order.paymentMethod)}
            </p>
            <p className="text-xs text-forest/75">
              Status recorded: <span className="font-semibold">{order.paymentStatus}</span>
            </p>
          </div>

          <div className="rounded-2xl border border-forest/15 bg-sand/45 p-6 space-y-3 shadow-card">
            <h2 className="font-serif text-2xl font-semibold text-forest">Order Summary</h2>
            <dl className="space-y-2.5 text-sm text-forest">
              <div className="flex justify-between">
                <dt className="text-forest/75">Subtotal</dt>
                <dd className="tabular-nums">{formatCurrency(order.subtotalAmount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-forest/75">Shipping</dt>
                <dd className="tabular-nums">
                  {order.shippingAmount === 0 ? 'Free' : formatCurrency(order.shippingAmount)}
                </dd>
              </div>
              <div className="flex justify-between pt-3 border-t border-forest/15 text-base font-semibold">
                <dt>Total</dt>
                <dd className="font-serif text-2xl tabular-nums">
                  {formatCurrency(order.totalAmount)}
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>

      {/* Native <dialog> confirmation for order cancellation */}
      <dialog
        ref={cancelDialogRef}
        aria-labelledby={cancelTitleId}
        aria-describedby={cancelDescId}
        onCancel={(e) => {
          if (isCancelling) {
            e.preventDefault();
          }
        }}
        onClose={() => {
          if (cancelDialogRef.current) {
            cancelDialogRef.current.returnValue = '';
          }
          setConfirmOpen(false);
        }}
        className="w-full max-w-md rounded-2xl border border-forest/20 bg-linen p-6 sm:p-8 text-forest shadow-editorial"
      >
        {confirmOpen && (
          <div className="space-y-4">
            <h2 id={cancelTitleId} className="font-serif text-2xl sm:text-3xl font-semibold">
              Cancel order #{order.orderNumber}?
            </h2>
            <p id={cancelDescId} className="text-sm text-forest/80 leading-relaxed">
              Cancelling this pending order will restore ordered inventory immediately.
              {order.paymentStatus === 'PAID'
                ? ' Because this order used Simulated Card Payment, its payment status will update to REFUNDED.'
                : ''}
            </p>
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                autoFocus
                onClick={closeCancelDialog}
                disabled={isCancelling}
                className="mm-btn-secondary px-5 py-2.5 text-sm"
              >
                Keep order
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCancel()}
                disabled={isCancelling}
                className="mm-btn-terracotta px-5 py-2.5 text-sm"
              >
                {isCancelling ? 'Cancelling…' : 'Yes, cancel order'}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
