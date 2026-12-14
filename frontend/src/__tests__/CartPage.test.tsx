import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { Navbar } from '../components/layout/Navbar';
import { ProtectedRoute } from '../components/routes/ProtectedRoute';
import { CartPage } from '../pages/CartPage';
import { TOKEN_STORAGE_KEY } from '../services/apiClient';
import { authService } from '../services/authService';
import { cartService } from '../services/cartService';
import type { CartResponse } from '../types/cart';

vi.mock('../services/authService', () => ({
  authService: {
    me: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
  },
}));

vi.mock('../services/cartService', () => ({
  cartService: {
    getCart: vi.fn(),
    addItem: vi.fn(),
    updateItemQuantity: vi.fn(),
    removeItem: vi.fn(),
    clearCart: vi.fn(),
  },
}));

const CUSTOMER_USER = {
  id: 12,
  fullName: 'Meera Nair',
  email: 'meera@example.com',
  role: 'CUSTOMER' as const,
};

function makeCartItem(overrides: Partial<CartResponse['items'][number]> = {}) {
  return {
    id: 101,
    productId: 4,
    productName: 'Minimalist LED Desk Lamp',
    productSlug: 'minimalist-led-desk-lamp',
    categoryName: 'Home & Living',
    productImageUrl: 'https://example.com/lamp.jpg',
    unitPrice: 1499,
    quantity: 1,
    lineTotal: 1499,
    stockQuantity: 10,
    available: true,
    availabilityMessage: null,
    ...overrides,
  };
}

function makeCart(overrides: Partial<CartResponse> = {}): CartResponse {
  return {
    items: [makeCartItem()],
    totalItems: 1,
    subtotalAmount: 1499,
    estimatedShippingAmount: 0,
    estimatedTotalAmount: 1499,
    hasUnavailableItems: false,
    ...overrides,
  };
}

function makeAxiosError(status: number, message: string): AxiosError {
  return new AxiosError(
    message,
    String(status),
    undefined,
    undefined,
    {
      status,
      statusText: 'Error',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: { message },
    },
  );
}

function LoginRedirectInspector() {
  const location = useLocation();
  return (
    <div>
      <h1>Login Page</h1>
      <p data-testid="redirect-url">{location.pathname + location.search}</p>
    </div>
  );
}

function renderCartApp(initialPath = '/cart', authenticated = true) {
  if (authenticated) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'customer-jwt-token');
    vi.mocked(authService.me).mockResolvedValue(CUSTOMER_USER);
  } else {
    window.localStorage.clear();
  }

  return render(
    <AuthProvider>
      <CartProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <Navbar />
          <Routes>
            <Route
              path="/cart"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <CartPage />
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<LoginRedirectInspector />} />
            <Route path="/products" element={<div>Catalogue Page</div>} />
            <Route path="/products/:id" element={<div>Product Details Page</div>} />
            <Route path="/checkout" element={<div>Checkout Page</div>} />
          </Routes>
        </MemoryRouter>
      </CartProvider>
    </AuthProvider>,
  );
}

describe('Stage D — CartPage', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('redirects unauthenticated visitors away from /cart to /login with redirect query', async () => {
    renderCartApp('/cart', false);

    expect(await screen.findByRole('heading', { name: /login page/i })).toBeInTheDocument();
    expect(screen.getByTestId('redirect-url')).toHaveTextContent('/login?redirect=%2Fcart');
    expect(cartService.getCart).not.toHaveBeenCalled();
  });

  it('renders loading screen then full editorial bag details from GET /api/v1/cart', async () => {
    let resolveCart!: (value: CartResponse) => void;
    vi.mocked(cartService.getCart).mockReturnValue(
      new Promise<CartResponse>((resolve) => {
        resolveCart = resolve;
      }),
    );

    renderCartApp('/cart', true);

    expect(await screen.findAllByText(/gathering your shopping bag/i)).not.toHaveLength(0);

    resolveCart(
      makeCart({
        items: [
          makeCartItem({
            quantity: 2,
            lineTotal: 2998,
          }),
        ],
        totalItems: 2,
        subtotalAmount: 2998,
        estimatedShippingAmount: 0,
        estimatedTotalAmount: 2998,
      }),
    );

    expect(await screen.findByRole('heading', { name: /^shopping bag$/i })).toBeInTheDocument();
    expect(screen.getByText('Home & Living')).toBeInTheDocument();
    const productLinks = screen.getAllByRole('link', { name: /minimalist led desk lamp/i });
    expect(productLinks.length).toBeGreaterThanOrEqual(1);
    productLinks.forEach((link) => expect(link).toHaveAttribute('href', '/products/4'));
    expect(screen.getByAltText('Minimalist LED Desk Lamp')).toBeInTheDocument();
    expect(screen.getByText(/₹1,499\.00/)).toBeInTheDocument();
    expect(screen.getByText(/in stock · 10 available/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /proceed to checkout/i })).toHaveAttribute(
      'href',
      '/checkout',
    );
  });

  it('renders error state with retry if GET /api/v1/cart fails on initial load', async () => {
    vi.mocked(cartService.getCart)
      .mockRejectedValueOnce(makeAxiosError(500, 'Cart service unavailable'))
      .mockResolvedValueOnce(makeCart());

    renderCartApp('/cart', true);

    expect(await screen.findByText(/unable to load shopping bag/i)).toBeInTheDocument();
    expect(screen.getByText(/cart service unavailable/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    expect(await screen.findByRole('heading', { name: /^shopping bag$/i })).toBeInTheDocument();
    expect(screen.getByText('Minimalist LED Desk Lamp')).toBeInTheDocument();
  });

  it('renders Morrow Market empty cart state with CTA to /products', async () => {
    vi.mocked(cartService.getCart).mockResolvedValue(
      makeCart({
        items: [],
        totalItems: 0,
        subtotalAmount: 0,
        estimatedShippingAmount: 0,
        estimatedTotalAmount: 0,
      }),
    );

    renderCartApp('/cart', true);

    expect(await screen.findByText(/your shopping bag is empty/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse the collection/i })).toHaveAttribute(
      'href',
      '/products',
    );
  });

  it('increases and decreases item quantity and synchronizes CartContext and Navbar badge', async () => {
    vi.mocked(cartService.getCart).mockResolvedValue(
      makeCart({
        items: [makeCartItem({ quantity: 2, lineTotal: 2998 })],
        totalItems: 2,
        subtotalAmount: 2998,
        estimatedShippingAmount: 0,
        estimatedTotalAmount: 2998,
      }),
    );

    vi.mocked(cartService.updateItemQuantity).mockResolvedValueOnce(
      makeCart({
        items: [makeCartItem({ quantity: 3, lineTotal: 4497 })],
        totalItems: 3,
        subtotalAmount: 4497,
        estimatedShippingAmount: 0,
        estimatedTotalAmount: 4497,
      }),
    );

    renderCartApp('/cart', true);

    const increaseBtn = await screen.findByRole('button', {
      name: /increase quantity of minimalist led desk lamp/i,
    });
    const nav = screen.getByRole('navigation', { name: /primary/i });
    expect(within(nav).getByText('2')).toBeInTheDocument();

    fireEvent.click(increaseBtn);

    await waitFor(() => {
      expect(cartService.updateItemQuantity).toHaveBeenCalledWith(101, { quantity: 3 });
      expect(within(nav).getByText('3')).toBeInTheDocument();
    });

    vi.mocked(cartService.updateItemQuantity).mockResolvedValueOnce(
      makeCart({
        items: [makeCartItem({ quantity: 1, lineTotal: 1499 })],
        totalItems: 1,
        subtotalAmount: 1499,
        estimatedShippingAmount: 0,
        estimatedTotalAmount: 1499,
      }),
    );

    const decreaseBtn = screen.getByRole('button', {
      name: /decrease quantity of minimalist led desk lamp/i,
    });
    fireEvent.click(decreaseBtn);

    await waitFor(() => {
      expect(cartService.updateItemQuantity).toHaveBeenCalledWith(101, { quantity: 2 });
      expect(within(nav).getByText('1')).toBeInTheDocument();
    });

    // At quantity 1, decrease control stays disabled
    expect(
      screen.getByRole('button', { name: /decrease quantity of minimalist led desk lamp/i }),
    ).toBeDisabled();
  });

  it('handles 409 conflict on quantity update without losing displayed cart items', async () => {
    vi.mocked(cartService.getCart).mockResolvedValue(
      makeCart({
        items: [makeCartItem({ quantity: 2, stockQuantity: 5, lineTotal: 2998 })],
        totalItems: 2,
        subtotalAmount: 2998,
        estimatedShippingAmount: 0,
        estimatedTotalAmount: 2998,
      }),
    );
    vi.mocked(cartService.updateItemQuantity).mockRejectedValue(
      makeAxiosError(409, 'Requested quantity (3) exceeds available stock (2)'),
    );

    renderCartApp('/cart', true);

    const increaseBtn = await screen.findByRole('button', {
      name: /increase quantity of minimalist led desk lamp/i,
    });
    fireEvent.click(increaseBtn);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /requested quantity \(3\) exceeds available stock \(2\)/i,
    );
    // Existing cart data remains visible instead of wiping the bag
    expect(screen.getByText('Minimalist LED Desk Lamp')).toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: /primary/i })).getByText('2')).toBeInTheDocument();
  });

  it('removes an individual item and updates cart count and Navbar badge', async () => {
    const secondItem = makeCartItem({
      id: 102,
      productId: 5,
      productName: 'Handthrown Matcha Bowl',
      categoryName: 'Kitchen & Dining',
      unitPrice: 799,
      quantity: 1,
      lineTotal: 799,
    });

    vi.mocked(cartService.getCart).mockResolvedValue(
      makeCart({
        items: [makeCartItem({ quantity: 1, lineTotal: 1499 }), secondItem],
        totalItems: 2,
        subtotalAmount: 2298,
        estimatedShippingAmount: 0,
        estimatedTotalAmount: 2298,
      }),
    );

    vi.mocked(cartService.removeItem).mockResolvedValue(
      makeCart({
        items: [secondItem],
        totalItems: 1,
        subtotalAmount: 799,
        estimatedShippingAmount: 49,
        estimatedTotalAmount: 848,
      }),
    );

    renderCartApp('/cart', true);

    const removeLampBtn = await screen.findByRole('button', {
      name: /remove minimalist led desk lamp from bag/i,
    });
    fireEvent.click(removeLampBtn);

    await waitFor(() => {
      expect(cartService.removeItem).toHaveBeenCalledWith(101);
      expect(screen.queryByText('Minimalist LED Desk Lamp')).not.toBeInTheDocument();
      expect(screen.getByText('Handthrown Matcha Bowl')).toBeInTheDocument();
      expect(within(screen.getByRole('navigation', { name: /primary/i })).getByText('1')).toBeInTheDocument();
    });
    expect(screen.getByRole('status')).toHaveTextContent(/removed minimalist led desk lamp/i);
  });

  it('requires confirmation before clearing the cart and preserves data if canceled or failed', async () => {
    vi.mocked(cartService.getCart).mockResolvedValue(makeCart());
    vi.mocked(cartService.clearCart).mockResolvedValue(undefined);

    renderCartApp('/cart', true);

    const clearTrigger = await screen.findByRole('button', { name: /clear bag/i });
    fireEvent.click(clearTrigger);

    // Dialog opens; safe Keep items button cancels without hitting API
    expect(await screen.findByRole('heading', { name: /clear your shopping bag/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /keep items/i }));
    expect(cartService.clearCart).not.toHaveBeenCalled();

    // Open again and confirm clearing
    fireEvent.click(screen.getByRole('button', { name: /clear bag/i }));
    fireEvent.click(await screen.findByRole('button', { name: /yes, clear bag/i }));

    await waitFor(() => {
      expect(cartService.clearCart).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/your shopping bag is empty/i)).toBeInTheDocument();
    });
    expect(
      within(screen.getByRole('navigation', { name: /primary/i })).queryByText('1'),
    ).not.toBeInTheDocument();
  });

  it('displays ₹49 shipping and remaining free-shipping amount when subtotal is below ₹999', async () => {
    vi.mocked(cartService.getCart).mockResolvedValue(
      makeCart({
        items: [
          makeCartItem({
            productName: 'Stoneware Espresso Cup',
            unitPrice: 599,
            quantity: 1,
            lineTotal: 599,
          }),
        ],
        totalItems: 1,
        subtotalAmount: 599,
        estimatedShippingAmount: 49,
        estimatedTotalAmount: 648,
      }),
    );

    renderCartApp('/cart', true);

    expect(await screen.findByText(/₹400\.00/)).toBeInTheDocument();
    expect(screen.getByText('₹49.00')).toBeInTheDocument();
    expect(screen.getByText('₹648.00')).toBeInTheDocument();
  });

  it('displays complimentary shipping when subtotal is exactly ₹999', async () => {
    vi.mocked(cartService.getCart).mockResolvedValue(
      makeCart({
        items: [
          makeCartItem({
            productName: 'Linen Napkin Set',
            unitPrice: 999,
            quantity: 1,
            lineTotal: 999,
          }),
        ],
        totalItems: 1,
        subtotalAmount: 999,
        estimatedShippingAmount: 0,
        estimatedTotalAmount: 999,
      }),
    );

    renderCartApp('/cart', true);

    expect(await screen.findByText(/complimentary shipping unlocked/i)).toBeInTheDocument();
    expect(screen.getByText('Free')).toBeInTheDocument();
  });

  it('displays complimentary shipping when subtotal is above ₹999 and disables checkout if item unavailable', async () => {
    vi.mocked(cartService.getCart).mockResolvedValue(
      makeCart({
        items: [
          makeCartItem({
            unitPrice: 1499,
            quantity: 1,
            lineTotal: 1499,
            available: false,
            availabilityMessage: 'Out of stock',
          }),
        ],
        totalItems: 1,
        subtotalAmount: 1499,
        estimatedShippingAmount: 0,
        estimatedTotalAmount: 1499,
        hasUnavailableItems: true,
      }),
    );

    renderCartApp('/cart', true);

    expect(await screen.findByText(/complimentary shipping unlocked/i)).toBeInTheDocument();
    expect(screen.getByText('Out of stock')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /proceed to checkout/i })).toBeDisabled();
  });
});
