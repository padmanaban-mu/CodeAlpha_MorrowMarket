import { FormEvent, useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  Check,
  CheckCircle2,
  CreditCard,
  Edit3,
  Lock,
  MapPin,
  Plus,
  ShoppingBag,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { addressService } from '../services/addressService';
import { orderService } from '../services/orderService';
import type { ApiErrorResponse } from '../types/api';
import type { Address, AddressRequest } from '../types/address';
import type { OrderResponse, PaymentMethod } from '../types/order';
import { formatCurrency } from '../utils/formatCurrency';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { EmptyState } from '../components/common/EmptyState';
import { AddressForm } from '../components/checkout/AddressForm';

const FREE_SHIPPING_THRESHOLD = 999;

function extractApiError(
  err: unknown,
  fallback: string,
): { message: string; status?: number; validationErrors?: Record<string, string> } {
  if (axios.isAxiosError<ApiErrorResponse>(err)) {
    return {
      message: err.response?.data?.message || fallback,
      status: err.response?.status,
      validationErrors: err.response?.data?.validationErrors,
    };
  }
  return { message: fallback };
}

function formatPaymentLabel(method: PaymentMethod): string {
  return method === 'SIMULATED_CARD' ? 'Simulated Card Payment' : 'Cash on Delivery';
}

/**
 * Editorial Morrow Market customer checkout flow backed by AddressController and OrderController.
 */
export function CheckoutPage() {
  const { cart, cartLoading, cartError, refreshCart, clearLocalCart } = useCart();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [addressLoadError, setAddressLoadError] = useState<string | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);

  const [addressFormMode, setAddressFormMode] = useState<'closed' | 'add' | 'edit'>('closed');
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);
  const [addressSaving, setAddressSaving] = useState(false);
  const [addressSaveError, setAddressSaveError] = useState<string | null>(null);
  const [addressFieldErrors, setAddressFieldErrors] = useState<
    Partial<Record<keyof AddressRequest, string>>
  >({});

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('SIMULATED_CARD');
  const [notes, setNotes] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutConflict, setCheckoutConflict] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<OrderResponse | null>(null);

  const checkoutFormId = useId();
  const notesId = useId();
  const notesHelpId = useId();
  const addressSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = placedOrder
      ? `Order ${placedOrder.orderNumber} Confirmed — Morrow Market`
      : 'Checkout — Morrow Market';
    return () => {
      document.title = 'Morrow Market — Find your everyday, beautifully.';
    };
  }, [placedOrder]);

  const loadAddresses = useCallback(async () => {
    setAddressesLoading(true);
    setAddressLoadError(null);
    try {
      const list = await addressService.listAddresses();
      setAddresses(list);
      if (list.length > 0) {
        const defaultAddr = list.find((addr) => addr.isDefault) ?? list[0];
        setSelectedAddressId((prev) =>
          prev && list.some((addr) => addr.id === prev) ? prev : defaultAddr.id,
        );
        setAddressFormMode('closed');
      } else {
        setSelectedAddressId(null);
        setAddressFormMode('add');
      }
    } catch (err) {
      const parsed = extractApiError(err, 'Unable to load your saved delivery addresses.');
      setAddressLoadError(parsed.message);
    } finally {
      setAddressesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAddresses();
  }, [loadAddresses]);

  const handleSaveAddress = async (payload: AddressRequest) => {
    if (addressSaving) return;

    setAddressSaving(true);
    setAddressSaveError(null);
    setAddressFieldErrors({});

    try {
      let saved: Address;
      if (addressFormMode === 'edit' && editingAddress) {
        saved = await addressService.updateAddress(editingAddress.id, payload);
        setAddresses((prev) => {
          const updated = prev.map((item) => {
            if (item.id === saved.id) return saved;
            return saved.isDefault ? { ...item, isDefault: false } : item;
          });
          return updated.sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
        });
      } else {
        saved = await addressService.createAddress(payload);
        setAddresses((prev) => {
          const adjusted = saved.isDefault
            ? prev.map((item) => ({ ...item, isDefault: false }))
            : prev;
          return [saved, ...adjusted].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
        });
      }
      setSelectedAddressId(saved.id);
      setAddressFormMode('closed');
      setEditingAddress(null);
      setCheckoutError(null);
    } catch (err) {
      const parsed = extractApiError(
        err,
        'Could not save this address. Please review the highlighted details.',
      );
      setAddressSaveError(parsed.message);
      if (parsed.validationErrors) {
        setAddressFieldErrors(
          parsed.validationErrors as Partial<Record<keyof AddressRequest, string>>,
        );
      }
    } finally {
      setAddressSaving(false);
    }
  };

  const handlePlaceOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current || isSubmitting) return;

    if (!cart || cart.items.length === 0) {
      setCheckoutError('Your shopping bag is empty. Add items before placing an order.');
      return;
    }

    if (cart.hasUnavailableItems) {
      setCheckoutError(
        'One or more items in your bag are currently unavailable or exceed stock. Please adjust your bag first.',
      );
      return;
    }

    if (!selectedAddressId || !addresses.some((addr) => addr.id === selectedAddressId)) {
      setCheckoutError('Please save and select a delivery address before placing your order.');
      addressSectionRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setCheckoutError(null);
    setCheckoutConflict(false);

    try {
      const order = await orderService.placeOrder({
        addressId: selectedAddressId,
        shippingAddress: null,
        saveAddress: false,
        paymentMethod,
        notes: notes.trim() || null,
      });
      setPlacedOrder(order);
      try {
        await refreshCart();
      } catch {
        clearLocalCart();
      }
    } catch (err) {
      const parsed = extractApiError(
        err,
        'We could not complete your order right now. Your shopping bag has been preserved.',
      );
      setCheckoutError(parsed.message);
      setCheckoutConflict(parsed.status === 409);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // Render confirmed order immediately from authoritative OrderResponse
  if (placedOrder) {
    const formattedDate = new Date(placedOrder.createdAt).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    return (
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
        <div
          role="status"
          className="rounded-2xl border border-sage/60 bg-sage/20 px-5 py-4 flex items-start gap-3 text-forest"
        >
          <CheckCircle2 className="h-5 w-5 text-forest shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold text-sm sm:text-base">
              Order placed successfully — thank you for shopping with Morrow Market.
            </p>
            <p className="text-xs sm:text-sm text-forest/80 mt-0.5">
              Order reference <span className="font-semibold">{placedOrder.orderNumber}</span>{' '}
              recorded on {formattedDate}.
            </p>
          </div>
        </div>

        <header className="space-y-2 border-b border-forest/15 pb-6">
          <p className="mm-eyebrow">Order Confirmation</p>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-forest">
            Order #{placedOrder.orderNumber}
          </h1>
          <div className="flex flex-wrap items-center gap-2 pt-2 text-xs font-medium">
            <span className="rounded-full border border-forest/20 bg-sand/50 px-3 py-1 text-forest">
              Order status: {placedOrder.status}
            </span>
            <span className="rounded-full border border-forest/20 bg-linen px-3 py-1 text-forest">
              Payment method: {formatPaymentLabel(placedOrder.paymentMethod)}
            </span>
            <span className="rounded-full border border-sage/60 bg-sage/20 px-3 py-1 text-forest">
              Payment status: {placedOrder.paymentStatus}
            </span>
          </div>
          {placedOrder.paymentMethod === 'SIMULATED_CARD' && (
            <p className="text-xs text-forest/70 pt-1">
              Simulated internship card payment completed. No real payment card was processed.
            </p>
          )}
        </header>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Items Purchased */}
          <div className="md:col-span-7 rounded-2xl border border-forest/15 bg-sand/35 p-6 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-forest">Items Ordered</h2>
            <ul className="divide-y divide-forest/10">
              {placedOrder.items.map((item) => (
                <li key={item.id} className="py-3.5 first:pt-0 last:pb-0 flex justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-medium text-forest">{item.productName}</p>
                    <p className="text-xs text-forest/70 mt-0.5">
                      SKU: {item.productSku} · Qty {item.quantity} ×{' '}
                      {formatCurrency(item.unitPrice)}
                    </p>
                  </div>
                  <p className="font-medium text-forest tabular-nums shrink-0">
                    {formatCurrency(item.lineTotal)}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          {/* Delivery & Totals */}
          <div className="md:col-span-5 space-y-6">
            <div className="rounded-2xl border border-forest/15 bg-linen p-6 space-y-3">
              <h2 className="font-serif text-2xl font-semibold text-forest">Delivery Details</h2>
              <div className="text-sm text-forest/85 space-y-0.5">
                <p className="font-semibold text-forest">
                  {placedOrder.shippingAddress.recipientName}
                </p>
                <p>{placedOrder.shippingAddress.phone}</p>
                <p>{placedOrder.shippingAddress.streetLine1}</p>
                {placedOrder.shippingAddress.streetLine2 && (
                  <p>{placedOrder.shippingAddress.streetLine2}</p>
                )}
                <p>
                  {placedOrder.shippingAddress.city}, {placedOrder.shippingAddress.state}{' '}
                  {placedOrder.shippingAddress.postalCode}
                </p>
                <p>{placedOrder.shippingAddress.country}</p>
              </div>
              {placedOrder.notes && (
                <p className="text-xs text-forest/75 pt-2 border-t border-forest/10">
                  <span className="font-semibold">Notes:</span> {placedOrder.notes}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-forest/15 bg-sand/45 p-6 space-y-3">
              <h2 className="font-serif text-2xl font-semibold text-forest">Order Totals</h2>
              <dl className="space-y-2 text-sm text-forest">
                <div className="flex justify-between">
                  <dt className="text-forest/75">Subtotal</dt>
                  <dd className="tabular-nums">{formatCurrency(placedOrder.subtotalAmount)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-forest/75">Shipping</dt>
                  <dd className="tabular-nums">
                    {placedOrder.shippingAmount === 0
                      ? 'Free'
                      : formatCurrency(placedOrder.shippingAmount)}
                  </dd>
                </div>
                <div className="flex justify-between pt-3 border-t border-forest/15 text-base font-semibold">
                  <dt>Total</dt>
                  <dd className="font-serif text-2xl tabular-nums">
                    {formatCurrency(placedOrder.totalAmount)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-2">
          <Link to={`/orders/${placedOrder.id}`} className="mm-btn-primary">
            View order details
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link to="/products" className="mm-btn-secondary">
            Continue shopping
          </Link>
          <Link to="/" className="mm-btn-secondary">
            Return to Home
          </Link>
        </div>
      </section>
    );
  }

  if ((cartLoading && !cart) || addressesLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <LoadingScreen message="Preparing your Morrow Market checkout…" />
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
            Unable to load checkout
          </h1>
          <p className="text-sm sm:text-base text-forest/75">{cartError}</p>
          <button type="button" onClick={() => void refreshCart()} className="mm-btn-primary">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <EmptyState
          title="Your shopping bag is empty"
          description="Add curated essentials to your shopping bag before proceeding to checkout."
          actionLabel="Browse the collection"
          actionTo="/products"
        />
      </div>
    );
  }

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
            <Link to="/cart" className="hover:text-forest transition-colors">
              Shopping Bag
            </Link>
          </li>
          <li aria-current="page" className="text-forest font-medium">
            Checkout
          </li>
        </ol>
      </nav>

      <header className="pb-6 border-b border-forest/15">
        <p className="mm-eyebrow">Final Review</p>
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-forest mt-1">
          Checkout
        </h1>
        <p className="mt-1.5 text-sm text-forest/75">
          Confirm your delivery destination and select how you would like to settle this order.
        </p>
      </header>

      {cart.hasUnavailableItems && (
        <div
          role="alert"
          className="mt-6 rounded-2xl border border-terracotta/50 bg-terracotta/15 px-5 py-4 flex flex-wrap items-center justify-between gap-4 text-sm text-forest"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              One or more items in your bag are out of stock or unavailable. Adjust your bag before
              placing your order.
            </span>
          </div>
          <Link to="/cart" className="mm-btn-secondary px-4 py-2 text-xs sm:text-sm">
            Review Shopping Bag
          </Link>
        </div>
      )}

      {checkoutError && (
        <div
          role="alert"
          className="mt-6 rounded-2xl border border-terracotta/50 bg-terracotta/15 px-5 py-4 flex flex-wrap items-center justify-between gap-4 text-sm text-forest"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-medium">{checkoutError}</p>
              <p className="text-xs text-forest/75 mt-0.5">
                Your shopping bag items have been preserved.
              </p>
            </div>
          </div>
          {checkoutConflict && (
            <Link to="/cart" className="mm-btn-secondary px-4 py-2 text-xs sm:text-sm">
              Adjust Shopping Bag
            </Link>
          )}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left Column: Delivery Address & Payment Method (kept as sibling sections so forms never nest) */}
        <div className="lg:col-span-7 space-y-8">
          {/* 1. Delivery Address Section */}
          <div
            ref={addressSectionRef}
            className="rounded-2xl border border-forest/15 bg-sand/35 p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <MapPin className="h-5 w-5 text-terracotta" aria-hidden="true" />
                <div>
                  <p className="mm-eyebrow text-[11px]">Step 1</p>
                  <h2 className="font-serif text-2xl font-semibold text-forest">
                    Delivery Address
                  </h2>
                </div>
              </div>

              {addressFormMode === 'closed' && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAddress(null);
                    setAddressSaveError(null);
                    setAddressFieldErrors({});
                    setAddressFormMode('add');
                  }}
                  className="mm-btn-secondary px-4 py-2 text-xs sm:text-sm"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add new address
                </button>
              )}
            </div>

            {addressLoadError && (
              <div
                role="alert"
                className="rounded-xl border border-terracotta/50 bg-terracotta/15 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-forest"
              >
                <span>{addressLoadError}</span>
                <button
                  type="button"
                  onClick={() => void loadAddresses()}
                  className="text-xs font-semibold underline underline-offset-4 hover:text-terracotta"
                >
                  Retry
                </button>
              </div>
            )}

            {addresses.length > 0 && (
              <fieldset className="space-y-3">
                <legend className="text-sm font-medium text-forest/80 mb-2">
                  Select delivery address
                </legend>
                <div className="space-y-3">
                  {addresses.map((addr) => {
                    const isSelected = selectedAddressId === addr.id;
                    return (
                      <div
                        key={addr.id}
                        className={`rounded-xl border p-4 transition-colors ${
                          isSelected
                            ? 'border-forest bg-linen shadow-card'
                            : 'border-forest/15 bg-linen/60 hover:border-forest/35'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                            <input
                              type="radio"
                              name="deliveryAddress"
                              value={addr.id}
                              checked={isSelected}
                              onChange={() => {
                                setSelectedAddressId(addr.id);
                                setCheckoutError(null);
                              }}
                              className="mt-1 h-4 w-4 shrink-0"
                            />
                            <div className="text-sm text-forest space-y-0.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold">{addr.recipientName}</span>
                                {addr.isDefault && (
                                  <span className="rounded-full border border-sage/60 bg-sage/20 px-2.5 py-0.5 text-[11px] font-medium text-forest">
                                    Default
                                  </span>
                                )}
                                {isSelected && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-forest px-2.5 py-0.5 text-[11px] font-medium text-linen">
                                    <Check className="h-3 w-3" aria-hidden="true" />
                                    Selected
                                  </span>
                                )}
                              </div>
                              <p className="text-forest/75">{addr.phone}</p>
                              <p className="text-forest/85">
                                {addr.streetLine1}
                                {addr.streetLine2 ? `, ${addr.streetLine2}` : ''}
                              </p>
                              <p className="text-forest/80">
                                {addr.city}, {addr.state} {addr.postalCode}, {addr.country}
                              </p>
                            </div>
                          </label>

                          <button
                            type="button"
                            onClick={() => {
                              setEditingAddress(addr);
                              setAddressSaveError(null);
                              setAddressFieldErrors({});
                              setAddressFormMode('edit');
                            }}
                            aria-label={`Edit address for ${addr.recipientName}`}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-forest/75 hover:bg-sand/70 hover:text-forest transition-colors shrink-0"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {addressFormMode !== 'closed' && (
              <AddressForm
                initialAddress={addressFormMode === 'edit' ? editingAddress : null}
                onSubmit={handleSaveAddress}
                onCancel={
                  addresses.length > 0
                    ? () => {
                        setAddressFormMode('closed');
                        setEditingAddress(null);
                        setAddressSaveError(null);
                        setAddressFieldErrors({});
                      }
                    : undefined
                }
                submitLabel={
                  addressFormMode === 'edit' ? 'Update address' : 'Save & use this address'
                }
                submitting={addressSaving}
                serverError={addressSaveError}
                serverFieldErrors={addressFieldErrors}
              />
            )}
          </div>

          {/* 2. Payment Method & Order Placement Form */}
          <form
            id={checkoutFormId}
            onSubmit={(e) => void handlePlaceOrder(e)}
            noValidate
            className="rounded-2xl border border-forest/15 bg-sand/35 p-6 space-y-6"
          >
            <div className="flex items-center gap-2.5">
              <Lock className="h-5 w-5 text-terracotta" aria-hidden="true" />
              <div>
                <p className="mm-eyebrow text-[11px]">Step 2</p>
                <h2 className="font-serif text-2xl font-semibold text-forest">Payment Method</h2>
              </div>
            </div>

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium text-forest/80 mb-2">
                Choose a payment method
              </legend>

              <label
                className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${
                  paymentMethod === 'SIMULATED_CARD'
                    ? 'border-forest bg-linen shadow-card'
                    : 'border-forest/15 bg-linen/60 hover:border-forest/35'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="SIMULATED_CARD"
                  checked={paymentMethod === 'SIMULATED_CARD'}
                  onChange={() => setPaymentMethod('SIMULATED_CARD')}
                  className="mt-1 h-4 w-4 shrink-0"
                />
                <div className="space-y-1 text-sm text-forest">
                  <div className="flex flex-wrap items-center gap-2">
                    <CreditCard className="h-4 w-4 text-forest" aria-hidden="true" />
                    <span className="font-semibold">Simulated Card Payment</span>
                    <span className="rounded-full border border-terracotta/40 bg-terracotta/15 px-2.5 py-0.5 text-[11px] font-medium text-forest">
                      Simulated internship demo
                    </span>
                  </div>
                  <p className="text-xs text-forest/75 leading-relaxed">
                    No real payment gateway or card number entry required. Selecting this simulates
                    immediate authorization and records payment status as PAID.
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${
                  paymentMethod === 'CASH_ON_DELIVERY'
                    ? 'border-forest bg-linen shadow-card'
                    : 'border-forest/15 bg-linen/60 hover:border-forest/35'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="CASH_ON_DELIVERY"
                  checked={paymentMethod === 'CASH_ON_DELIVERY'}
                  onChange={() => setPaymentMethod('CASH_ON_DELIVERY')}
                  className="mt-1 h-4 w-4 shrink-0"
                />
                <div className="space-y-1 text-sm text-forest">
                  <div className="flex flex-wrap items-center gap-2">
                    <Banknote className="h-4 w-4 text-forest" aria-hidden="true" />
                    <span className="font-semibold">Cash on Delivery (COD)</span>
                  </div>
                  <p className="text-xs text-forest/75 leading-relaxed">
                    Pay in cash or UPI upon delivery at your doorstep. Payment remains PENDING until
                    collected.
                  </p>
                </div>
              </label>
            </fieldset>

            <div>
              <label htmlFor={notesId} className="block mm-eyebrow mb-2">
                Delivery instructions (optional)
              </label>
              <textarea
                id={notesId}
                name="notes"
                rows={3}
                maxLength={1000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                aria-describedby={notesHelpId}
                placeholder="Gate code, preferred delivery timing, or porch drop-off note"
                className="w-full rounded-xl border border-forest/20 bg-linen px-4 py-3 text-base sm:text-sm text-forest placeholder:text-forest/45 focus:border-forest focus:outline-none"
              />
              <p id={notesHelpId} className="mt-1 text-xs text-forest/65">
                Up to 1,000 characters. Shared on your order receipt.
              </p>
            </div>
          </form>
        </div>

        {/* Right Column: Authoritative Order Summary */}
        <aside className="lg:col-span-5 rounded-2xl border border-forest/15 bg-sand/45 p-6 shadow-editorial space-y-6 lg:sticky lg:top-24">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="mm-eyebrow">Summary</p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-forest mt-1">
                Order Summary
              </h2>
            </div>
            <Link
              to="/cart"
              className="text-xs font-medium text-forest underline underline-offset-4 hover:text-terracotta"
            >
              Edit bag
            </Link>
          </div>

          <ul className="divide-y divide-forest/15">
            {cart.items.map((item) => (
              <li key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-forest">{item.productName}</p>
                  <p className="text-xs text-forest/70 mt-0.5">
                    Qty {item.quantity} × {formatCurrency(item.unitPrice)}
                  </p>
                </div>
                <p className="text-sm font-semibold text-forest tabular-nums shrink-0">
                  {formatCurrency(item.lineTotal)}
                </p>
              </li>
            ))}
          </ul>

          <dl className="space-y-3 text-sm text-forest border-t border-forest/15 pt-4">
            <div className="flex items-center justify-between">
              <dt className="text-forest/75">Subtotal</dt>
              <dd className="font-medium tabular-nums">{formatCurrency(cart.subtotalAmount)}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-forest/75">Shipping</dt>
              <dd className="font-medium tabular-nums">
                {cart.estimatedShippingAmount === 0 && cart.subtotalAmount > 0 ? (
                  <span className="font-semibold text-forest">Free</span>
                ) : (
                  formatCurrency(cart.estimatedShippingAmount)
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-forest/15 text-base font-semibold">
              <dt>Total</dt>
              <dd className="font-serif text-2xl tabular-nums">
                {formatCurrency(cart.estimatedTotalAmount)}
              </dd>
            </div>
          </dl>

          <p className="text-xs text-forest/65 leading-relaxed">
            Free shipping applies at or above {formatCurrency(FREE_SHIPPING_THRESHOLD)}; ₹49.00 flat
            shipping applies below {formatCurrency(FREE_SHIPPING_THRESHOLD)}. Final stock and totals
            are verified atomically on submission.
          </p>

          <button
            type="submit"
            form={checkoutFormId}
            disabled={isSubmitting || cart.hasUnavailableItems}
            className="mm-btn-terracotta w-full py-3.5 text-sm font-semibold"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            {isSubmitting
              ? 'Placing your order…'
              : paymentMethod === 'SIMULATED_CARD'
                ? `Complete simulated payment · ${formatCurrency(cart.estimatedTotalAmount)}`
                : `Place COD order · ${formatCurrency(cart.estimatedTotalAmount)}`}
          </button>
        </aside>
      </div>
    </section>
  );
}
