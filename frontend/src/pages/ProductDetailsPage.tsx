import { useCallback, useEffect, useId, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import {
  AlertCircle,
  CheckCircle2,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { productService } from '../services/productService';
import type { Product } from '../types/product';
import type { ApiErrorResponse } from '../types/api';
import { formatCurrency } from '../utils/formatCurrency';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { MorrowLogo } from '../components/brand/MorrowLogo';

/**
 * Editorial product detail page connected to GET /api/v1/products/{id} and POST /api/v1/cart/items.
 */
export function ProductDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated, isAdmin, authLoading } = useAuth();
  const { addToCart } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const [quantityInput, setQuantityInput] = useState('1');
  const [quantityError, setQuantityError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cartSuccess, setCartSuccess] = useState<{ message: string; totalItems: number } | null>(
    null,
  );
  const [cartError, setCartError] = useState<string | null>(null);

  const qtyInputId = useId();
  const qtyErrorId = useId();

  const numericId = id && /^\d+$/.test(id) ? Number(id) : null;

  const loadProduct = useCallback(async () => {
    if (numericId === null || numericId <= 0) {
      setLoading(false);
      setNotFound(true);
      setProduct(null);
      return;
    }

    setLoading(true);
    setNotFound(false);
    setLoadError(null);
    setImgFailed(false);

    try {
      const data = await productService.getProductById(numericId);
      setProduct(data);

      const requestedQtyRaw = searchParams.get('qty');
      if (requestedQtyRaw && /^\d+$/.test(requestedQtyRaw) && data.stockQuantity > 0) {
        const clamped = Math.min(Math.max(Number(requestedQtyRaw), 1), data.stockQuantity);
        setQuantityInput(String(clamped));
      } else {
        setQuantityInput('1');
      }
      setQuantityError(null);
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        setNotFound(true);
        setProduct(null);
      } else {
        setLoadError(
          'We could not retrieve this product right now. Please verify the backend connection and try again.',
        );
      }
    } finally {
      setLoading(false);
    }
  }, [numericId, searchParams]);

  useEffect(() => {
    void loadProduct();
  }, [loadProduct]);

  useEffect(() => {
    if (product) {
      document.title = `${product.name} — Morrow Market`;
    } else if (notFound) {
      document.title = 'Product Not Found — Morrow Market';
    }
    return () => {
      document.title = 'Morrow Market — Find your everyday, beautifully.';
    };
  }, [product, notFound]);

  const validateQuantity = (raw: string, currentProduct: Product): number | null => {
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) {
      setQuantityError('Enter a whole number quantity of at least 1.');
      return null;
    }
    const parsed = Number(trimmed);
    if (parsed < 1) {
      setQuantityError('Minimum quantity is 1.');
      return null;
    }
    if (parsed > currentProduct.stockQuantity) {
      setQuantityError(`Only ${currentProduct.stockQuantity} units are currently available.`);
      return null;
    }
    setQuantityError(null);
    return parsed;
  };

  const handleStepQuantity = (delta: number) => {
    if (!product || product.stockQuantity <= 0) return;
    const current = /^\d+$/.test(quantityInput) ? Number(quantityInput) : 1;
    const next = Math.min(Math.max(current + delta, 1), product.stockQuantity);
    setQuantityInput(String(next));
    setQuantityError(null);
    setCartSuccess(null);
    setCartError(null);
  };

  const handleAddToCart = async () => {
    if (!product || !product.inStock || isSubmitting || authLoading) {
      return;
    }

    setCartSuccess(null);
    setCartError(null);

    const validQty = validateQuantity(quantityInput, product);
    if (validQty === null) {
      return;
    }

    if (!isAuthenticated) {
      const returnPath = `/products/${product.id}?qty=${validQty}`;
      navigate(`/login?redirect=${encodeURIComponent(returnPath)}`, {
        state: {
          from: returnPath,
          pendingAdd: { productId: product.id, quantity: validQty },
        },
      });
      return;
    }

    if (isAdmin) {
      setCartError(
        'Administrator accounts cannot place customer orders. Please sign in with a customer account.',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const updatedCart = await addToCart(product.id, validQty);
      setCartSuccess({
        message: `Added ${validQty} × ${product.name} to your bag.`,
        totalItems: updatedCart.totalItems,
      });
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err)) {
        const status = err.response?.status;
        if (status === 401) {
          const returnPath = `/products/${product.id}?qty=${validQty}`;
          navigate(`/login?redirect=${encodeURIComponent(returnPath)}`, {
            state: {
              from: returnPath,
              pendingAdd: { productId: product.id, quantity: validQty },
            },
          });
          return;
        }
        const serverMessage = err.response?.data?.message;
        setCartError(
          serverMessage || 'Unable to add this item to your bag. Please check stock and try again.',
        );
      } else {
        setCartError('Unable to add this item to your bag right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <LoadingScreen message="Loading piece details…" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <EmptyState
          title="Product not found"
          description="This item may have been archived, removed from the shelf, or the link may be incorrect."
          actionLabel="Browse the Catalog"
          actionTo="/products"
        />
      </div>
    );
  }

  if (loadError || !product) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <ErrorState
          title="Unable to load product details"
          message={loadError ?? 'Product data could not be loaded.'}
          onRetry={() => void loadProduct()}
          homeLink
        />
      </div>
    );
  }

  const isLowStock = product.inStock && product.stockQuantity <= 5;
  const stockSummary = !product.inStock
    ? 'Sold out — Currently unavailable'
    : isLowStock
      ? `Low stock · Only ${product.stockQuantity} left`
      : `In stock · ${product.stockQuantity} available`;

  const currentQtyNum = /^\d+$/.test(quantityInput) ? Number(quantityInput) : 1;

  return (
    <div>
      {/* Breadcrumb Navigation */}
      <div className="border-b border-forest/15 bg-sand/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
          <nav aria-label="Breadcrumbs" className="mm-breadcrumb">
            <ol>
              <li>
                <Link to="/" className="hover:text-forest hover:underline underline-offset-4">
                  Home
                </Link>
              </li>
              <li>
                <Link
                  to="/products"
                  className="hover:text-forest hover:underline underline-offset-4"
                >
                  Catalog
                </Link>
              </li>
              <li>
                <Link
                  to={`/products?categorySlug=${encodeURIComponent(product.category.slug)}`}
                  className="hover:text-forest hover:underline underline-offset-4"
                >
                  {product.category.name}
                </Link>
              </li>
              <li>
                <Link
                  to={`/products/${product.id}`}
                  aria-current="page"
                  className="font-semibold text-forest"
                >
                  {product.name}
                </Link>
              </li>
            </ol>
          </nav>
        </div>
      </div>

      {/* Main Editorial Product Detail Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left: Spacious Framed Product Photography */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-forest/15 bg-sand/45 p-4 sm:p-6 shadow-editorial">
              <div className="aspect-[4/5] overflow-hidden rounded-xl bg-sand">
                {product.imageUrl && !imgFailed ? (
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    {...({ fetchpriority: 'high' } as Record<string, string>)}
                    onError={() => setImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div
                    role="img"
                    aria-label={`${product.name} product placeholder`}
                    className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-linen via-sand to-sage/20 p-8 text-center"
                  >
                    <MorrowLogo variant="mark" tone="dark" size="lg" />
                    <p className="mt-4 font-serif text-2xl font-medium text-forest">
                      {product.name}
                    </p>
                    <p className="mt-1 text-xs uppercase tracking-[0.18em] text-forest/65">
                      Morrow Market · {product.category.name}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right: Structured Editorial Information & Purchase Panel */}
          <div className="lg:col-span-6 space-y-7">
            <div className="space-y-3 border-b border-forest/15 pb-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  to={`/products?categorySlug=${encodeURIComponent(product.category.slug)}`}
                  className="text-xs font-semibold uppercase tracking-[0.18em] text-sage hover:text-terracotta transition-colors"
                >
                  {product.category.name}
                </Link>
                <span className="text-xs font-medium uppercase tracking-[0.14em] text-forest/60">
                  SKU · {product.sku}
                </span>
              </div>

              <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-forest leading-[1.08]">
                {product.name}
              </h1>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <p className="font-sans text-2xl sm:text-3xl font-semibold tabular-nums text-forest">
                  {formatCurrency(product.price)}
                </p>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold ${
                    !product.inStock
                      ? 'bg-terracotta/20 text-forest border border-terracotta/40'
                      : isLowStock
                        ? 'bg-terracotta/15 text-forest border border-terracotta/30'
                        : 'bg-sage/20 text-forest border border-sage/35'
                  }`}
                >
                  {stockSummary}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="mm-eyebrow">About this piece</h2>
              <p className="text-base text-forest/85 leading-relaxed max-w-[58ch]">
                {product.description}
              </p>
            </div>

            {/* Purchase Panel */}
            <div className="rounded-xl border border-forest/15 bg-sand/35 p-5 sm:p-6 space-y-5">
              {product.inStock ? (
                <div className="space-y-2">
                  <label
                    htmlFor={qtyInputId}
                    className="block mm-eyebrow"
                  >
                    Quantity
                  </label>
                  <div className="flex items-center gap-3">
                    <div className="inline-flex items-center rounded-full border border-forest/25 bg-linen">
                      <button
                        type="button"
                        onClick={() => handleStepQuantity(-1)}
                        disabled={currentQtyNum <= 1 || isSubmitting}
                        aria-label="Decrease quantity"
                        className="inline-flex h-11 w-11 items-center justify-center rounded-l-full text-forest hover:bg-sand/60 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <input
                        id={qtyInputId}
                        name="quantity"
                        type="text"
                        inputMode="numeric"
                        value={quantityInput}
                        onChange={(e) => {
                          setQuantityInput(e.target.value);
                          setCartSuccess(null);
                          setCartError(null);
                          if (quantityError) {
                            validateQuantity(e.target.value, product);
                          }
                        }}
                        onBlur={() => validateQuantity(quantityInput, product)}
                        aria-invalid={quantityError ? 'true' : undefined}
                        aria-describedby={quantityError ? qtyErrorId : undefined}
                        className="w-14 bg-transparent text-center text-base sm:text-sm font-semibold tabular-nums text-forest focus:outline-none"
                      />

                      <button
                        type="button"
                        onClick={() => handleStepQuantity(1)}
                        disabled={currentQtyNum >= product.stockQuantity || isSubmitting}
                        aria-label="Increase quantity"
                        className="inline-flex h-11 w-11 items-center justify-center rounded-r-full text-forest hover:bg-sand/60 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <span className="text-xs text-forest/70 tabular-nums">
                      {product.stockQuantity} in stock
                    </span>
                  </div>
                  {quantityError && (
                    <p id={qtyErrorId} role="alert" className="text-xs font-medium text-terracotta">
                      {quantityError}
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-lg border border-terracotta/30 bg-terracotta/10 px-4 py-3 text-sm text-forest">
                  This item is currently out of stock and cannot be added to your bag.
                </div>
              )}

              <button
                type="button"
                onClick={() => void handleAddToCart()}
                disabled={!product.inStock || isSubmitting || isAdmin}
                className="mm-btn-terracotta w-full py-3.5 text-sm font-semibold"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                {!product.inStock
                  ? 'Currently Sold Out'
                  : isSubmitting
                    ? 'Adding to bag…'
                    : isAuthenticated
                      ? 'Add to Bag'
                      : 'Sign in to Add to Bag'}
              </button>

              {isAdmin && (
                <p className="text-xs text-forest/75 text-center">
                  Signed in as administrator. Customer accounts are required for shopping bag actions.
                </p>
              )}

              {cartSuccess && (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-xl border border-sage/50 bg-sage/15 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-forest"
                >
                  <span className="inline-flex items-center gap-2 font-medium">
                    <CheckCircle2 className="h-4 w-4 text-forest shrink-0" aria-hidden="true" />
                    {cartSuccess.message}
                  </span>
                  <Link
                    to="/cart"
                    className="font-semibold underline decoration-terracotta decoration-2 underline-offset-4 hover:text-terracotta shrink-0"
                  >
                    View Bag ({cartSuccess.totalItems})
                  </Link>
                </div>
              )}

              {cartError && (
                <div
                  role="alert"
                  className="rounded-xl border border-terracotta/45 bg-terracotta/15 px-4 py-3 flex items-start gap-2.5 text-sm text-forest"
                >
                  <AlertCircle className="h-4 w-4 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{cartError}</span>
                </div>
              )}
            </div>

            {/* House Delivery & Stock Assurance */}
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-forest/15">
              <div className="flex items-start gap-3">
                <Truck className="h-5 w-5 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <dt className="text-sm font-semibold text-forest">
                    {product.price >= 999 ? 'Complimentary delivery' : 'Transparent INR shipping'}
                  </dt>
                  <dd className="text-xs text-forest/70 mt-0.5">
                    Free shipping on orders of ₹999 or more; ₹49 flat fee below ₹999.
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-5 w-5 text-sage shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <dt className="text-sm font-semibold text-forest">Live inventory check</dt>
                  <dd className="text-xs text-forest/70 mt-0.5">
                    Quantities verified at bag update and checkout.
                  </dd>
                </div>
              </div>
            </dl>
          </div>
        </div>
      </section>
    </div>
  );
}
