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
  User,
} from 'lucide-react';
import { adminService } from '../services/adminService';
import type { ApiErrorResponse } from '../types/api';
import type { AdminOrderDetailResponse } from '../types/admin';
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

function extractAdminError(err: unknown, fallback: string): { message: string; status?: number } {
  if (axios.isAxiosError<ApiErrorResponse>(err)) {
    return {
      message: err.response?.data?.message || fallback,
      status: err.response?.status,
    };
  }
  return { message: fallback };
}

function getTransitionActionLabel(targetStatus: OrderStatus): string {
  switch (targetStatus) {
    case 'CONFIRMED':
      return 'Confirm order';
    case 'PROCESSING':
      return 'Start processing';
    case 'SHIPPED':
      return 'Mark as shipped';
    case 'DELIVERED':
      return 'Mark as delivered';
    case 'CANCELLED':
      return 'Cancel order';
    case 'PENDING':
    default:
      return `Set ${targetStatus}`;
  }
}

function getTransitionConsequenceNote(
  targetStatus: OrderStatus,
  order: AdminOrderDetailResponse,
): string {
  if (targetStatus === 'CANCELLED') {
    if (order.paymentMethod === 'SIMULATED_CARD' && order.paymentStatus === 'PAID') {
      return 'Cancelling will restore reserved product inventory on the server and mark the simulated card payment as REFUNDED.';
    }
    return 'Cancelling will mark this order as CANCELLED and restore reserved product inventory on the server.';
  }
  if (targetStatus === 'DELIVERED' && order.paymentMethod === 'CASH_ON_DELIVERY') {
    return 'Marking as DELIVERED will complete fulfillment and update the Cash on Delivery payment status to PAID on the server.';
  }
  return `This updates the live order status to ${targetStatus} for both the store console and the customer order view.`;
}

/**
 * Administrative order inspection & state-machine transition view backed by
 * GET /api/v1/admin/orders/{id} and PUT /api/v1/admin/orders/{id}/status.
 */
export function AdminOrderDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const numericId = Number(id);
  const validId = Boolean(id && Number.isInteger(numericId) && numericId > 0);

  const [order, setOrder] = useState<AdminOrderDetailResponse | null>(null);
  const [loading, setLoading] = useState(validId);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | undefined>(undefined);

  const [pendingTargetStatus, setPendingTargetStatus] = useState<OrderStatus | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [transitionError, setTransitionError] = useState<string | null>(null);
  const [transitionSuccess, setTransitionSuccess] = useState<string | null>(null);

  const submittingRef = useRef(false);
  const confirmDialogRef = useRef<HTMLDialogElement>(null);
  const dialogTitleId = useId();
  const dialogDescId = useId();
  const itemsHeadingId = useId();

  useEffect(() => {
    document.title = order
      ? `Order ${order.orderNumber} — Morrow Market Admin`
      : 'Order Details — Morrow Market Admin';
    return () => {
      document.title = 'Morrow Market — Find your everyday, beautifully.';
    };
  }, [order]);

  const loadOrder = useCallback(async () => {
    if (!validId) return;
    setLoading(true);
    setLoadError(null);
    setErrorStatus(undefined);
    try {
      const data = await adminService.getOrderById(numericId);
      setOrder(data);
    } catch (err) {
      const parsed = extractAdminError(err, 'Unable to load order details right now.');
      setLoadError(parsed.message);
      setErrorStatus(parsed.status);
    } finally {
      setLoading(false);
    }
  }, [numericId, validId]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  const openConfirmDialog = (targetStatus: OrderStatus) => {
    setTransitionError(null);
    setTransitionSuccess(null);
    setPendingTargetStatus(targetStatus);
    const dialog = confirmDialogRef.current;
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    }
  };

  const closeConfirmDialog = () => {
    if (submittingRef.current) return;
    const dialog = confirmDialogRef.current;
    if (dialog && dialog.open) {
      dialog.close('');
    }
    setPendingTargetStatus(null);
  };

  const handleConfirmTransition = async () => {
    if (!order || !pendingTargetStatus || submittingRef.current) return;

    submittingRef.current = true;
    setIsUpdating(true);
    setTransitionError(null);
    setTransitionSuccess(null);

    try {
      const updated = await adminService.updateOrderStatus(order.id, {
        status: pendingTargetStatus,
      });
      setOrder(updated);

      const parts = [`Order status updated to ${updated.status}.`];
      if (updated.status === 'CANCELLED') {
        parts.push('Reserved inventory was restored by the server.');
        if (updated.paymentStatus === 'REFUNDED') {
          parts.push('Payment status is now REFUNDED.');
        }
      } else if (updated.status === 'DELIVERED' && updated.paymentStatus === 'PAID') {
        parts.push('Payment status is now PAID.');
      }
      setTransitionSuccess(parts.join(' '));

      const dialog = confirmDialogRef.current;
      if (dialog && dialog.open) {
        dialog.close('');
      }
      setPendingTargetStatus(null);
    } catch (err) {
      const parsed = extractAdminError(
        err,
        'Unable to update order status right now. Refresh the order and try again.',
      );
      setTransitionError(parsed.message);
      const dialog = confirmDialogRef.current;
      if (dialog && dialog.open) {
        dialog.close('');
      }
      setPendingTargetStatus(null);
    } finally {
      submittingRef.current = false;
      setIsUpdating(false);
    }
  };

  if (!validId) {
    return (
      <div className="mm-surface-card p-6 sm:p-10">
        <EmptyState
          title="Invalid Order ID"
          description="The requested admin order URL does not specify a valid numeric order ID."
          actionLabel="Back to Customer Orders"
          actionTo="/admin/orders"
        />
      </div>
    );
  }

  if (loading && !order && !loadError) {
    return <LoadingScreen message="Loading order details…" />;
  }

  if (loadError) {
    return (
      <div className="space-y-6">
        <Link
          to="/admin/orders"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-forest/80 hover:text-forest"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to orders
        </Link>

        <div
          role="alert"
          className="rounded-2xl border border-terracotta/45 bg-terracotta/10 p-6 text-forest space-y-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h1 className="font-serif text-2xl font-semibold text-forest">
                {errorStatus === 404 ? 'Order not found' : 'Could not load order'}
              </h1>
              <p className="mt-1 text-sm text-forest/80">{loadError}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => void loadOrder()} className="mm-btn-secondary">
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
            <Link to="/admin/orders" className="mm-btn-primary">
              Return to orders
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!order) return null;

  const isTerminal = order.allowedNextStatuses.length === 0;

  return (
    <div className="space-y-8">
      <nav className="mm-breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li>
            <Link to="/admin" className="hover:text-forest">
              Dashboard
            </Link>
          </li>
          <li>
            <Link to="/admin/orders" className="hover:text-forest">
              Orders
            </Link>
          </li>
          <li aria-current="page" className="font-medium text-forest">
            {order.orderNumber}
          </li>
        </ol>
      </nav>

      <header className="flex flex-col gap-5 border-b border-forest/15 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="mm-eyebrow mb-2">Order Record</p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-forest">
              {order.orderNumber}
            </h1>
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${getOrderStatusBadgeClass(order.status)}`}
            >
              {order.status}
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${getPaymentStatusBadgeClass(order.paymentStatus)}`}
            >
              Payment: {order.paymentStatus}
            </span>
          </div>
          <p className="mt-2 text-xs sm:text-sm text-forest/75">
            Placed {formatOrderDate(order.createdAt)} · Last updated{' '}
            {formatOrderDate(order.updatedAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadOrder()}
            disabled={loading || isUpdating}
            className="mm-btn-secondary !px-4 !py-2"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh order
          </button>
          <Link to="/admin/orders" className="mm-btn-secondary !px-4 !py-2">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All orders
          </Link>
        </div>
      </header>

      {transitionSuccess && (
        <div
          role="status"
          className="rounded-2xl border border-sage/60 bg-sage/20 p-4 text-sm text-forest flex items-start gap-3"
        >
          <CheckCircle2 className="h-5 w-5 text-forest shrink-0 mt-0.5" aria-hidden="true" />
          <p>{transitionSuccess}</p>
        </div>
      )}

      {transitionError && (
        <div
          role="alert"
          className="rounded-2xl border border-terracotta/50 bg-terracotta/10 p-4 text-sm text-forest flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-forest">Status transition rejected</p>
              <p className="mt-0.5 text-forest/85">{transitionError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadOrder()}
            className="mm-btn-secondary !px-4 !py-2 self-start sm:self-auto"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh order
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <section
            aria-label="Order status transitions"
            className="mm-surface-card p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-forest">
                  Fulfillment Status Controls
                </h2>
                <p className="mt-1 text-sm text-forest/75">
                  Only server-permitted next transitions for{' '}
                  <span className="font-semibold text-forest">{order.status}</span> are offered.
                </p>
              </div>
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${getOrderStatusBadgeClass(order.status)}`}
              >
                Current: {order.status}
              </span>
            </div>

            {isTerminal ? (
              <p className="rounded-xl border border-forest/15 bg-linen px-4 py-3 text-sm text-forest/80">
                This order is in terminal state <span className="font-semibold">{order.status}</span>
                . No further status transitions are permitted.
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                {order.allowedNextStatuses.map((nextStatus) => {
                  const isCancel = nextStatus === 'CANCELLED';
                  return (
                    <button
                      key={nextStatus}
                      type="button"
                      disabled={isUpdating}
                      onClick={() => openConfirmDialog(nextStatus)}
                      className={
                        isCancel
                          ? 'mm-btn-terracotta !px-5 !py-2.5'
                          : 'mm-btn-primary !px-5 !py-2.5'
                      }
                    >
                      {getTransitionActionLabel(nextStatus)}
                    </button>
                  );
                })}
              </div>
            )}

            <p className="text-xs text-forest/65">
              Status validation, stock restoration on cancellation, and payment updates are enforced
              atomically by the backend.
            </p>
          </section>

          <section aria-labelledby={itemsHeadingId} className="mm-surface-card overflow-hidden">
            <div className="border-b border-forest/15 px-5 py-4 sm:px-6">
              <h2 id={itemsHeadingId} className="font-serif text-2xl font-semibold text-forest">
                Order Items Snapshot ({order.items.length})
              </h2>
              <p className="mt-1 text-xs text-forest/70">
                Historical product names, SKUs, and unit prices recorded at checkout.
              </p>
            </div>

            <div className="mm-table-wrapper p-4 sm:p-0">
              <table className="mm-admin-table text-left text-sm">
                <thead className="border-b border-forest/15 bg-sand/60 text-xs font-semibold uppercase tracking-[0.12em] text-forest/75">
                  <tr>
                    <th scope="col" className="px-5 py-3.5">
                      Product
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-right">
                      Unit Price
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-right">
                      Qty
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right">
                      Line Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-forest/10 bg-linen/80">
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <th scope="row" className="px-5 py-4 font-normal align-top">
                        <p className="font-semibold text-forest">{item.productName}</p>
                        <p className="mt-0.5 text-xs text-forest/70">SKU: {item.productSku}</p>
                      </th>
                      <td
                        data-label="Unit Price"
                        className="px-4 py-4 align-top text-forest md:text-right"
                      >
                        {formatCurrency(item.unitPrice)}
                      </td>
                      <td
                        data-label="Qty"
                        className="px-4 py-4 align-top text-forest md:text-right"
                      >
                        {item.quantity}
                      </td>
                      <td
                        data-label="Line Total"
                        className="px-5 py-4 align-top font-semibold text-forest md:text-right"
                      >
                        {formatCurrency(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <aside className="space-y-6 lg:col-span-4">
          <section className="mm-surface-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-terracotta" aria-hidden="true" />
              <h2 className="font-serif text-2xl font-semibold text-forest">
                Payment & Totals
              </h2>
            </div>

            <dl className="space-y-2.5 text-sm border-b border-forest/15 pb-4">
              <div className="flex items-center justify-between">
                <dt className="text-forest/75">Subtotal</dt>
                <dd className="font-medium text-forest">{formatCurrency(order.subtotalAmount)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-forest/75">Shipping</dt>
                <dd className="font-medium text-forest">
                  {order.shippingAmount === 0 ? 'Free' : formatCurrency(order.shippingAmount)}
                </dd>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-forest/10 text-base">
                <dt className="font-semibold text-forest">Total</dt>
                <dd className="font-semibold text-forest">{formatCurrency(order.totalAmount)}</dd>
              </div>
            </dl>

            <dl className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-forest/75">Method</dt>
                <dd className="font-medium text-forest text-right">
                  {formatPaymentMethodLabel(order.paymentMethod)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-forest/75">Payment status</dt>
                <dd>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getPaymentStatusBadgeClass(order.paymentStatus)}`}
                  >
                    {order.paymentStatus}
                  </span>
                </dd>
              </div>
            </dl>
          </section>

          <section className="mm-surface-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <User className="h-5 w-5 text-forest/75" aria-hidden="true" />
              <h2 className="font-serif text-2xl font-semibold text-forest">Customer</h2>
            </div>
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-forest">{order.customer.fullName}</p>
              <p className="text-forest/80 break-all">{order.customer.email}</p>
              <p className="text-xs text-forest/65">Customer ID #{order.customer.id}</p>
            </div>
          </section>

          <section className="mm-surface-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-forest/75" aria-hidden="true" />
              <h2 className="font-serif text-2xl font-semibold text-forest">
                Shipping Snapshot
              </h2>
            </div>
            <address className="not-italic space-y-1 text-sm text-forest/85">
              <p className="font-semibold text-forest">{order.shippingAddress.recipientName}</p>
              <p>{order.shippingAddress.phone}</p>
              <p>{order.shippingAddress.streetLine1}</p>
              {order.shippingAddress.streetLine2 && <p>{order.shippingAddress.streetLine2}</p>}
              <p>
                {order.shippingAddress.city}, {order.shippingAddress.state}{' '}
                {order.shippingAddress.postalCode}
              </p>
              <p>{order.shippingAddress.country}</p>
            </address>

            {order.notes && (
              <div className="rounded-xl border border-forest/15 bg-linen p-3 text-xs text-forest/80">
                <p className="font-semibold uppercase tracking-[0.1em] text-forest/65 mb-1">
                  Order Note
                </p>
                <p>{order.notes}</p>
              </div>
            )}
          </section>
        </aside>
      </div>

      <dialog
        ref={confirmDialogRef}
        aria-labelledby={dialogTitleId}
        aria-describedby={dialogDescId}
        onCancel={(e) => {
          if (isUpdating) {
            e.preventDefault();
          } else {
            setPendingTargetStatus(null);
          }
        }}
        onClose={() => {
          if (!submittingRef.current) {
            setPendingTargetStatus(null);
          }
        }}
        className="w-[min(32rem,calc(100%-2rem))] rounded-2xl border border-forest/20 bg-linen p-6 text-forest shadow-elevated"
      >
        <h2 id={dialogTitleId} className="font-serif text-2xl font-semibold text-forest">
          Confirm Order Status Update
        </h2>

        {pendingTargetStatus && (
          <div id={dialogDescId} className="mt-3 space-y-3 text-sm text-forest/85">
            <p>
              Change order <span className="font-semibold text-forest">{order.orderNumber}</span>{' '}
              from <span className="font-semibold">{order.status}</span> to{' '}
              <span className="font-semibold text-forest">{pendingTargetStatus}</span>?
            </p>
            <p className="rounded-xl border border-forest/15 bg-sand/45 p-3 text-xs leading-relaxed text-forest/85">
              {getTransitionConsequenceNote(pendingTargetStatus, order)}
            </p>
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            autoFocus
            disabled={isUpdating}
            onClick={closeConfirmDialog}
            className="mm-btn-secondary !px-5 !py-2.5"
          >
            Keep current status
          </button>
          <button
            type="button"
            disabled={isUpdating || !pendingTargetStatus}
            onClick={() => void handleConfirmTransition()}
            className={
              pendingTargetStatus === 'CANCELLED'
                ? 'mm-btn-terracotta !px-5 !py-2.5'
                : 'mm-btn-primary !px-5 !py-2.5'
            }
          >
            {isUpdating ? 'Updating…' : 'Confirm transition'}
          </button>
        </div>
      </dialog>
    </div>
  );
}
