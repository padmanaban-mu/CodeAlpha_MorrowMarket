import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { ProductDetailsPage } from '../pages/ProductDetailsPage';
import { TOKEN_STORAGE_KEY } from '../services/apiClient';
import { authService } from '../services/authService';
import { productService } from '../services/productService';
import { cartService } from '../services/cartService';

vi.mock('../services/authService', () => ({
  authService: {
    me: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
  },
}));

vi.mock('../services/productService', () => ({
  productService: {
    getProducts: vi.fn(),
    getProductById: vi.fn(),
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

const IN_STOCK_PRODUCT = {
  id: 10,
  name: 'Wireless Noise-Cancelling Headphones',
  slug: 'wireless-noise-cancelling-headphones',
  sku: 'ELC-1001',
  description: 'Over-ear wireless headphones with 30-hour battery life.',
  price: 2499,
  stockQuantity: 4,
  imageUrl: 'https://example.com/headphones.jpg',
  active: true,
  inStock: true,
  category: {
    id: 1,
    name: 'Electronics',
    slug: 'electronics',
    description: 'Audio gear',
  },
  createdAt: '2026-12-10T00:00:00Z',
};

function LoginRedirectInspector() {
  const location = useLocation();
  return (
    <div>
      <p>Login Target</p>
      <p data-testid="login-url">{location.pathname + location.search}</p>
    </div>
  );
}

function renderProductDetails(initialPath = '/products/10') {
  return render(
    <AuthProvider>
      <CartProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route path="/products/:id" element={<ProductDetailsPage />} />
            <Route path="/login" element={<LoginRedirectInspector />} />
            <Route path="/cart" element={<div>Bag Page</div>} />
          </Routes>
        </MemoryRouter>
      </CartProvider>
    </AuthProvider>,
  );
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

describe('Stage B — ProductDetailsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders loading, full product details, breadcrumbs, and image error fallback', async () => {
    vi.mocked(productService.getProductById).mockResolvedValue(IN_STOCK_PRODUCT);

    renderProductDetails('/products/10');
    expect(screen.getByRole('status')).toBeInTheDocument();

    expect(
      await screen.findByRole('heading', { name: 'Wireless Noise-Cancelling Headphones' }),
    ).toBeInTheDocument();
    expect(screen.getByText('₹2,499.00')).toBeInTheDocument();
    expect(screen.getByText('SKU · ELC-1001')).toBeInTheDocument();
    expect(screen.getByText('Low stock · Only 4 left')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Breadcrumbs' })).toBeInTheDocument();

    const img = screen.getByRole('img', { name: 'Wireless Noise-Cancelling Headphones' });
    fireEvent.error(img);
    expect(
      await screen.findByRole('img', {
        name: 'Wireless Noise-Cancelling Headphones product placeholder',
      }),
    ).toBeInTheDocument();
  });

  it('renders 404 not found state and API retry error state', async () => {
    vi.mocked(productService.getProductById).mockRejectedValueOnce(
      makeAxiosError(404, 'Product not found'),
    );
    renderProductDetails('/products/999');
    expect(await screen.findByText('Product not found')).toBeInTheDocument();

    // Non-numeric ID shows not found without calling API
    cleanup();
    vi.clearAllMocks();
    renderProductDetails('/products/invalid-id');
    expect(await screen.findByText('Product not found')).toBeInTheDocument();
    expect(productService.getProductById).not.toHaveBeenCalled();

    // Network/500 failure shows ErrorState and retries on click
    cleanup();
    vi.mocked(productService.getProductById)
      .mockRejectedValueOnce(new Error('Server offline'))
      .mockResolvedValueOnce(IN_STOCK_PRODUCT);

    renderProductDetails('/products/10');
    expect(await screen.findByText('Unable to load product details')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Try again/i }));
    expect(
      await screen.findByRole('heading', { name: 'Wireless Noise-Cancelling Headphones' }),
    ).toBeInTheDocument();
  });

  it('disables purchasing for out-of-stock products and validates quantities', async () => {
    vi.mocked(productService.getProductById).mockResolvedValueOnce({
      ...IN_STOCK_PRODUCT,
      stockQuantity: 0,
      inStock: false,
    });

    renderProductDetails('/products/10');
    expect(await screen.findByText('Sold out — Currently unavailable')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Currently Sold Out/i })).toBeDisabled();

    // Now render in-stock (max 4) and test invalid quantities
    cleanup();
    vi.mocked(productService.getProductById).mockResolvedValueOnce(IN_STOCK_PRODUCT);
    renderProductDetails('/products/10');
    const qtyInput = await screen.findByLabelText('Quantity');

    fireEvent.change(qtyInput, { target: { value: '9' } });
    fireEvent.blur(qtyInput);
    expect(await screen.findByText('Only 4 units are currently available.')).toBeInTheDocument();

    fireEvent.change(qtyInput, { target: { value: '0' } });
    fireEvent.blur(qtyInput);
    expect(await screen.findByText('Minimum quantity is 1.')).toBeInTheDocument();
  });

  it('redirects unauthenticated customer to /login preserving product and quantity', async () => {
    vi.mocked(productService.getProductById).mockResolvedValue(IN_STOCK_PRODUCT);

    renderProductDetails('/products/10');
    await screen.findByRole('heading', { name: 'Wireless Noise-Cancelling Headphones' });

    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity' }));
    expect(screen.getByLabelText('Quantity')).toHaveValue('2');

    fireEvent.click(screen.getByRole('button', { name: /Sign in to Add to Bag/i }));

    expect(await screen.findByText('Login Target')).toBeInTheDocument();
    expect(screen.getByTestId('login-url')).toHaveTextContent(
      '/login?redirect=%2Fproducts%2F10%3Fqty%3D2',
    );
    expect(cartService.addItem).not.toHaveBeenCalled();
  });

  it('adds item to cart when authenticated and handles 409 conflict stock errors', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'valid.jwt.token');
    vi.mocked(authService.me).mockResolvedValue({
      id: 2,
      fullName: 'Ananya Sharma',
      email: 'ananya@morrow.test',
      role: 'CUSTOMER',
    });
    vi.mocked(cartService.getCart).mockResolvedValue({
      items: [],
      totalItems: 0,
      subtotalAmount: 0,
      estimatedShippingAmount: 0,
      estimatedTotalAmount: 0,
      hasUnavailableItems: false,
    });
    vi.mocked(productService.getProductById).mockResolvedValue(IN_STOCK_PRODUCT);
    vi.mocked(cartService.addItem).mockResolvedValueOnce({
      items: [],
      totalItems: 2,
      subtotalAmount: 4998,
      estimatedShippingAmount: 0,
      estimatedTotalAmount: 4998,
      hasUnavailableItems: false,
    });

    // Preserves ?qty=2 passed back after login redirect
    renderProductDetails('/products/10?qty=2');

    const addBtn = await screen.findByRole('button', { name: 'Add to Bag' });
    await waitFor(() => expect(addBtn).toBeEnabled());
    expect(screen.getByLabelText('Quantity')).toHaveValue('2');

    fireEvent.click(addBtn);

    await waitFor(() => {
      expect(cartService.addItem).toHaveBeenCalledWith({ productId: 10, quantity: 2 });
    });
    expect(
      await screen.findByText('Added 2 × Wireless Noise-Cancelling Headphones to your bag.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View Bag (2)' })).toHaveAttribute('href', '/cart');

    // Simulate 409 Conflict from backend when cart + new qty exceeds real stock
    vi.mocked(cartService.addItem).mockRejectedValueOnce(
      makeAxiosError(409, 'Requested quantity exceeds available stock (4)'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add to Bag' }));
    expect(
      await screen.findByText('Requested quantity exceeds available stock (4)'),
    ).toBeInTheDocument();
  });
});
