import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import type { ApiErrorResponse } from '../types/api';
import type { CartItem } from '../types/cart';
import { formatCurrency } from '../utils/formatCurrency';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { EmptyState } from '../components/common/EmptyState';

const FREE_SHIPPING_THRESHOLD = 999;

function extractErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorResponse>(err)) {
    return err.response?.data?.message || fallback;
  }
  return fallback;
}

/**
 * Editorial Morrow Market shopping bag page powered by backend CartService totals and stock checks.
 */
export function CartPage() {
  const {
    cart,
    cartLoading,
    cartError,
    refreshCart,
    updateItemQuantity,
    removeItem,
    clearCart,
  } = useCart();

  const [pendingItemIds, setPendingItemIds] = useState<number[]>([]);
  const [isClearing, setIsClearing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const clearDialogRef = useRef<HTMLDialogElement>(null);
  const clearTitleId = useId();
  const clearDescId = useId();

  useEffect(() => {
    document.title = 'Shopping Bag — Morrow Market';
    return () => {
      document.title = 'Morrow Market — Find your everyday, beautifully.';
    };
  }, []);

  const openClearConfirmation = () => {
    setActionError(null);
    setConfirmClearOpen(true);
    const dialog = clearDialogRef.current;
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    }
  };

  const closeClearConfirmation = () => {
    const dialog = clearDialogRef.current;
    if (dialog && dialog.open) {
      dialog.close('');
    }
    setConfirmClearOpen(false);
  };

  const handleQuantityChange = async (item: CartItem, nextQty: number) => {
    if (pendingItemIds.includes(item.id) || isClearing) return;
    if (nextQty < 1 || nextQty > item.stockQuantity || !item.available) return;

    setActionError(null);
    setStatusMessage(null);
    setPendingItemIds((prev) => [...prev, item.id]);

    try {
      await updateItemQuantity(item.id, nextQty);
      setStatusMessage(`Updated ${item.productName} quantity to ${nextQty}.`);
    } catch (err) {
      setActionError(
        extractErrorMessage(
          err,
          `Could not update quantity for ${item.productName}. Please try again.`,
        ),
      );
    } finally {
      setPendingItemIds((prev) => prev.filter((id) => id !== item.id));
    }
  };

  const handleRemoveItem = async (item: CartItem) => {
    if (pendingItemIds.includes(item.id) || isClearing) return;

    setActionError(null);
    setStatusMessage(null);
    setPendingItemIds((prev) => [...prev, item.id]);

    try {
      await removeItem(item.id);
      setStatusMessage(`Removed ${item.productName} from your shopping bag.`);
    } catch (err) {
      setActionError(
        extractErrorMessage(
          err,
          `Could not remove ${item.productName}. Please try again.`,
        ),
      );
    } finally {
      setPendingItemIds((prev) => prev.filter((id) => id !== item.id));
    }
  };

  const handleConfirmClearCart = async () => {
    if (isClearing) return;

    setActionError(null);
    setStatusMessage(null);
    setIsClearing(true);

    try {
      await clearCart();
      closeClearConfirmation();
      setStatusMessage('Cleared all items from your shopping bag.');
    } catch (err) {
      closeClearConfirmation();
      setActionError(
        extractErrorMessage(err, 'Could not clear your shopping bag. Please try again.'),
      );
    } finally {
      setIsClearing(false);
    }
  };

  if (cartLoading && !cart) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <LoadingScreen message="Gathering your shopping bag…" />
      </div>
    );
  }

  if (cartError && !cart) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div
          role="alert"
          className="mm-surface-card max-w-xl mx-auto px-6 py-10 text-center space-y-4"
        >
          <AlertCircle className="h-8 w-8 text-terracotta mx-auto" aria-hidden="true" />
          <h1 className="font-serif text-3xl font-semibold text-forest">
            Unable to load shopping bag
          </h1>
          <p className="text-sm sm:text-base text-forest/75">{cartError}</p>
          <button
            type="button"
            onClick={() => void refreshCart()}
            className="mm-btn-primary"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const items = cart?.items ?? [];
  const isEmpty = items.length === 0;
  const subtotalAmount = cart?.subtotalAmount ?? 0;
  const shippingAmount = cart?.estimatedShippingAmount ?? 0;
  const totalAmount = cart?.estimatedTotalAmount ?? 0;
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotalAmount);
  const qualifiesForFreeShipping = subtotalAmount >= FREE_SHIPPING_THRESHOLD;
  const shippingProgressPercent = Math.min(
    100,
    Math.round((subtotalAmount / FREE_SHIPPING_THRESHOLD) * 100),
  );
  const hasUnavailableItems = Boolean(cart?.hasUnavailableItems);
  const anyItemPending = pendingItemIds.length > 0 || isClearing;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <nav aria-label="Breadcrumb" className="mm-breadcrumb mb-6">
        <ol>
          <li>
            <Link to="/" className="hover:text-forest transition-colors">
              Home
            </Link>
          </li>
          <li>
            <Link to="/products" className="hover:text-forest transition-colors">
              Shop All
            </Link>
          </li>
          <li aria-current="page" className="text-forest font-medium">
            Shopping Bag
          </li>
        </ol>
      </nav>

      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-forest/15">
        <div>
          <p className="mm-eyebrow">Your Curation</p>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-forest mt-1">
            Shopping Bag
          </h1>
          {!isEmpty && (
            <p className="mt-1.5 text-sm text-forest/75">
              {cart?.totalItems} {cart?.totalItems === 1 ? 'piece' : 'pieces'} reserved for review
            </p>
          )}
        </div>

        {!isEmpty && (
          <button
            type="button"
            onClick={openClearConfirmation}
            disabled={anyItemPending}
            className="mm-btn-secondary self-start sm:self-auto px-4 py-2 text-xs sm:text-sm"
          >
            <Trash2 className="h-4 w-4 text-terracotta" aria-hidden="true" />
            Clear bag
          </button>
        )}
      </header>

      {(actionError || cartError) && (
        <div
          role="alert"
          className="mt-6 rounded-2xl border border-terracotta/50 bg-terracotta/15 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm text-forest"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
            <span>{actionError || cartError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setActionError(null);
              void refreshCart();
            }}
            className="text-xs font-semibold underline underline-offset-4 hover:text-terracotta"
          >
            Sync bag
          </button>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="mt-6 rounded-2xl border border-sage/60 bg-sage/20 px-4 py-3 flex items-center gap-2.5 text-sm text-forest"
        >
          <CheckCircle2 className="h-4 w-4 text-forest shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {isEmpty ? (
        <div className="py-12 sm:py-16">
          <EmptyState
            title="Your shopping bag is empty"
            description="Explore Morrow Market’s tactile objects for the kitchen, table, and living room — each priced transparently with live stock."
            actionLabel="Browse the collection"
            actionTo="/products"
          />
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Bag Line Items */}
          <div className="lg:col-span-8">
            <ul className="space-y-4">
              {items.map((item) => {
                const isUpdatingItem = pendingItemIds.includes(item.id) || isClearing;
                const imageFailed = Boolean(failedImages[item.id]);
                const canDecrease = !isUpdatingItem && item.quantity > 1 && item.available;
                const canIncrease =
                  !isUpdatingItem && item.available && item.quantity < item.stockQuantity;

                return (
                  <li
                    key={item.id}
                    className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
                      item.available
                        ? 'border-forest/15 bg-sand/35'
                        : 'border-terracotta/50 bg-terracotta/10'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row gap-4 sm:gap-5">
                      {/* Thumbnail */}
                      <Link
                        to={`/products/${item.productId}`}
                        className="w-full sm:w-28 h-40 sm:h-28 shrink-0 rounded-xl overflow-hidden bg-linen border border-forest/10 flex items-center justify-center"
                      >
                        {item.productImageUrl && !imageFailed ? (
                          <img
                            src={item.productImageUrl}
                            alt={item.productName}
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                            }
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center text-forest/40 p-2 text-center">
                            <ShoppingBag className="h-7 w-7 mb-1" aria-hidden="true" />
                            <span className="text-[11px] uppercase tracking-widest">
                              Morrow Market
                            </span>
                          </div>
                        )}
                      </Link>

                      {/* Details & Controls */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-4">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div className="min-w-0">
                            {item.categoryName && (
                              <p className="mm-eyebrow text-[11px] text-forest/65">
                                {item.categoryName}
                              </p>
                            )}
                            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-forest mt-0.5 leading-snug">
                              <Link
                                to={`/products/${item.productId}`}
                                className="hover:text-terracotta transition-colors"
                              >
                                {item.productName}
                              </Link>
                            </h2>
                            <p className="mt-1 text-sm text-forest/75">
                              Unit price:{' '}
                              <span className="font-medium text-forest tabular-nums">
                                {formatCurrency(item.unitPrice)}
                              </span>
                            </p>
                          </div>

                          <div className="sm:text-right shrink-0">
                            <p className="text-xs uppercase tracking-widest text-forest/60">
                              Line subtotal
                            </p>
                            <p className="font-serif text-2xl font-semibold text-forest tabular-nums">
                              {formatCurrency(item.lineTotal)}
                            </p>
                          </div>
                        </div>

                        {/* Availability Row */}
                        <div className="flex flex-wrap items-center gap-2">
                          {item.available ? (
                            <span className="inline-flex items-center rounded-full border border-sage/50 bg-sage/20 px-3 py-1 text-xs font-medium text-forest">
                              In stock · {item.stockQuantity} available
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-terracotta/50 bg-terracotta/15 px-3 py-1 text-xs font-semibold text-forest">
                              <AlertCircle
                                className="h-3.5 w-3.5 text-terracotta"
                                aria-hidden="true"
                              />
                              {item.availabilityMessage || 'Currently unavailable'}
                            </span>
                          )}
                          {isUpdatingItem && (
                            <span className="text-xs text-forest/65 italic">Updating…</span>
                          )}
                        </div>

                        {/* Stepper & Remove */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-forest/10">
                          <div className="inline-flex items-center rounded-full border border-forest/20 bg-linen">
                            <button
                              type="button"
                              onClick={() => void handleQuantityChange(item, item.quantity - 1)}
                              disabled={!canDecrease}
                              aria-label={`Decrease quantity of ${item.productName}`}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-l-full text-forest hover:bg-sand/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                              <Minus className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <span
                              aria-live="polite"
                              className="min-w-[2.5rem] px-2 text-center text-sm font-semibold tabular-nums text-forest"
                            >
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleQuantityChange(item, item.quantity + 1)}
                              disabled={!canIncrease}
                              aria-label={`Increase quantity of ${item.productName}`}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-r-full text-forest hover:bg-sand/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                              <Plus className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => void handleRemoveItem(item)}
                            disabled={isUpdatingItem}
                            aria-label={`Remove ${item.productName} from bag`}
                            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs sm:text-sm font-medium text-forest/75 hover:bg-terracotta/15 hover:text-terracotta disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Editorial Order Summary */}
          <aside className="lg:col-span-4 rounded-2xl border border-forest/15 bg-sand/45 p-6 shadow-editorial space-y-6 lg:sticky lg:top-24">
            <div>
              <p className="mm-eyebrow">Summary</p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-forest mt-1">
                Order Summary
              </h2>
            </div>

            {/* Free shipping meter backed by backend subtotalAmount */}
            <div className="rounded-xl border border-forest/15 bg-linen/85 p-4 space-y-2.5">
              <div className="flex items-start gap-2.5 text-xs sm:text-sm text-forest">
                <Truck className="h-4 w-4 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
                {qualifiesForFreeShipping ? (
                  <p>
                    <span className="font-semibold">Complimentary shipping unlocked</span> on orders
                    of {formatCurrency(FREE_SHIPPING_THRESHOLD)} or more.
                  </p>
                ) : (
                  <p>
                    Add{' '}
                    <span className="font-semibold tabular-nums">
                      {formatCurrency(remainingForFreeShipping)}
                    </span>{' '}
                    more for <span className="font-semibold">free shipping</span> (orders below{' '}
                    {formatCurrency(FREE_SHIPPING_THRESHOLD)} incur ₹49.00 shipping).
                  </p>
                )}
              </div>
              <div
                aria-hidden="true"
                className="h-1.5 w-full rounded-full bg-sand overflow-hidden"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    qualifiesForFreeShipping ? 'bg-forest' : 'bg-terracotta'
                  }`}
                  style={{ width: `${shippingProgressPercent}%` }}
                />
              </div>
            </div>

            <dl className="space-y-3 text-sm text-forest border-t border-forest/15 pt-4">
              <div className="flex items-center justify-between">
                <dt className="text-forest/75">Subtotal</dt>
                <dd className="font-medium tabular-nums">{formatCurrency(subtotalAmount)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-forest/75">Shipping</dt>
                <dd className="font-medium tabular-nums">
                  {shippingAmount === 0 && subtotalAmount > 0 ? (
                    <span className="text-forest font-semibold">Free</span>
                  ) : (
                    formatCurrency(shippingAmount)
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-forest/15 text-base font-semibold">
                <dt>Estimated Total</dt>
                <dd className="font-serif text-2xl tabular-nums">{formatCurrency(totalAmount)}</dd>
              </div>
            </dl>

            <p className="text-xs text-forest/65 leading-relaxed">
              Prices and shipping rates are confirmed by Morrow Market servers. No additional tax
              applies.
            </p>

            {hasUnavailableItems ? (
              <div className="space-y-3">
                <p role="alert" className="text-xs font-medium text-terracotta">
                  One or more items in your bag are unavailable or exceed stock. Remove or update
                  them before proceeding to checkout.
                </p>
                <button
                  type="button"
                  disabled
                  className="mm-btn-terracotta w-full py-3.5 text-sm font-semibold"
                >
                  Proceed to Checkout
                </button>
              </div>
            ) : (
              <Link
                to="/checkout"
                className={`mm-btn-terracotta w-full py-3.5 text-sm font-semibold ${
                  anyItemPending ? 'pointer-events-none opacity-60' : ''
                }`}
              >
                Proceed to Checkout
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}

            <Link to="/products" className="mm-btn-secondary w-full py-3 text-sm">
              Continue shopping
            </Link>
          </aside>
        </div>
      )}

      {/* Native <dialog> confirmation to avoid accidental Clear Bag deletion */}
      <dialog
        ref={clearDialogRef}
        aria-labelledby={clearTitleId}
        aria-describedby={clearDescId}
        onCancel={(e) => {
          if (isClearing) {
            e.preventDefault();
          }
        }}
        onClose={() => {
          if (clearDialogRef.current) {
            clearDialogRef.current.returnValue = '';
          }
          setConfirmClearOpen(false);
        }}
        className="w-full max-w-md rounded-2xl border border-forest/20 bg-linen p-6 sm:p-8 text-forest shadow-editorial"
      >
        {confirmClearOpen && (
          <div className="space-y-4">
            <h2 id={clearTitleId} className="font-serif text-2xl sm:text-3xl font-semibold">
              Clear your shopping bag?
            </h2>
            <p id={clearDescId} className="text-sm text-forest/80 leading-relaxed">
              This will remove all {items.length} {items.length === 1 ? 'item' : 'items'} currently
              in your bag. You can always browse the collection again afterward.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                autoFocus
                onClick={closeClearConfirmation}
                disabled={isClearing}
                className="mm-btn-secondary px-5 py-2.5 text-sm"
              >
                Keep items
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmClearCart()}
                disabled={isClearing}
                className="mm-btn-terracotta px-5 py-2.5 text-sm"
              >
                {isClearing ? 'Clearing…' : 'Yes, clear bag'}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
