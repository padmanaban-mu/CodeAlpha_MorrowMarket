import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { MainLayout } from '../components/layout/MainLayout';
import { Navbar } from '../components/layout/Navbar';
import { ProtectedRoute } from '../components/routes/ProtectedRoute';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { ProductDetailsPage } from '../pages/ProductDetailsPage';
import { TOKEN_STORAGE_KEY, UNAUTHORIZED_EVENT } from '../services/apiClient';
import { authService } from '../services/authService';
import { cartService } from '../services/cartService';
import { productService } from '../services/productService';
import { getSafeRedirectPath } from '../utils/safeRedirect';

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

vi.mock('../services/productService', () => ({
  productService: {
    getProducts: vi.fn(),
    getProductById: vi.fn(),
  },
}));

const CUSTOMER_USER = {
  id: 7,
  fullName: 'Ananya Sharma',
  email: 'ananya@example.com',
  role: 'CUSTOMER' as const,
};

const PRODUCT_FOUR = {
  id: 4,
  name: 'Handwoven Table Runner',
  slug: 'handwoven-table-runner',
  sku: 'HOM-4004',
  description: 'Textured cotton-linen table runner woven in natural oatmeal.',
  price: 1299,
  stockQuantity: 8,
  imageUrl: 'https://example.com/runner.jpg',
  active: true,
  inStock: true,
  category: {
    id: 2,
    name: 'Home & Living',
    slug: 'home-living',
    description: 'Home textiles',
  },
  createdAt: '2026-12-10T00:00:00Z',
};

function LocationInspector({ label }: { label: string }) {
  const location = useLocation();
  return (
    <div>
      <p>{label}</p>
      <p data-testid="current-location">{location.pathname + location.search}</p>
    </div>
  );
}

function makeAxiosError(
  status: number,
  message: string,
  validationErrors?: Record<string, string>,
): AxiosError {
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
      data: validationErrors ? { message, validationErrors } : { message },
    },
  );
}

function renderAuthApp(initialPath = '/login') {
  return render(
    <AuthProvider>
      <CartProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <Navbar />
          <Routes>
            <Route path="/" element={<LocationInspector label="Home Page" />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/products/:id" element={<ProductDetailsPage />} />
            <Route
              path="/cart"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <LocationInspector label="Protected Bag Page" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/orders"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <LocationInspector label="Protected Orders Page" />
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </CartProvider>
    </AuthProvider>,
  );
}

describe('Stage C — Customer Authentication & Redirect Continuity', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    window.localStorage.clear();
    vi.mocked(cartService.getCart).mockResolvedValue({
      items: [],
      totalItems: 0,
      subtotalAmount: 0,
      estimatedShippingAmount: 0,
      estimatedTotalAmount: 0,
      hasUnavailableItems: false,
    });
    vi.mocked(productService.getProductById).mockResolvedValue(PRODUCT_FOUR);
  });

  describe('getSafeRedirectPath', () => {
    it('preserves safe internal paths and query parameters', () => {
      expect(getSafeRedirectPath('/products/4?qty=2')).toBe('/products/4?qty=2');
      expect(getSafeRedirectPath('/cart')).toBe('/cart');
      expect(getSafeRedirectPath('/products?category=ceramics#grid')).toBe(
        '/products?category=ceramics#grid',
      );
    });

    it('rejects external URLs, protocol-relative paths, backslash bypasses, and auth loops', () => {
      expect(getSafeRedirectPath('https://evil.example.com/phish')).toBe('/');
      expect(getSafeRedirectPath('http://localhost:9999/steal')).toBe('/');
      expect(getSafeRedirectPath('//evil.example.com/path')).toBe('/');
      expect(getSafeRedirectPath('/\\evil.example.com')).toBe('/');
      expect(getSafeRedirectPath('javascript:alert(1)')).toBe('/');
      expect(getSafeRedirectPath('/login')).toBe('/');
      expect(getSafeRedirectPath('/register?redirect=/cart')).toBe('/');
      expect(getSafeRedirectPath(null, '/products')).toBe('/products');
    });
  });

  describe('LoginPage', () => {
    it('shows client-side validation errors and toggles password visibility', async () => {
      renderAuthApp('/login');

      fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

      expect(await screen.findByText(/email address is required/i)).toBeInTheDocument();
      expect(screen.getByText(/password is required/i)).toBeInTheDocument();
      expect(authService.login).not.toHaveBeenCalled();

      const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
      expect(passwordInput.type).toBe('password');

      const toggleBtn = screen.getByRole('button', { name: /show password/i });
      fireEvent.click(toggleBtn);
      expect(passwordInput.type).toBe('text');
      expect(screen.getByRole('button', { name: /hide password/i })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    it('displays feedback on invalid credentials (401)', async () => {
      vi.mocked(authService.login).mockRejectedValue(
        makeAxiosError(401, 'Invalid email or password'),
      );

      renderAuthApp('/login');

      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'ananya@example.com' },
      });
      fireEvent.change(screen.getByLabelText(/^password$/i), {
        target: { value: 'WrongPassword1' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

      expect(await screen.findByRole('alert')).toHaveTextContent(/invalid email or password/i);
      expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    });

    it('logs in, updates AuthContext/Navbar, and preserves redirect destination with query params', async () => {
      vi.mocked(authService.login).mockResolvedValue({
        accessToken: 'jwt-customer-token',
        tokenType: 'Bearer',
        expiresInMs: 86400000,
        user: CUSTOMER_USER,
      });

      renderAuthApp('/login?redirect=%2Fproducts%2F4%3Fqty%3D2');

      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'ANANYA@example.com' },
      });
      fireEvent.change(screen.getByLabelText(/^password$/i), {
        target: { value: 'SecretPass1' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

      expect(await screen.findByRole('heading', { name: /handwoven table runner/i })).toBeInTheDocument();
      expect(authService.login).toHaveBeenCalledWith({
        email: 'ANANYA@example.com',
        password: 'SecretPass1',
      });
      expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('jwt-customer-token');
      expect(screen.getByText('Ananya Sharma')).toBeInTheDocument();

      // Preserves requested quantity without automatically submitting twice
      const qtyInput = screen.getByLabelText(/^quantity$/i) as HTMLInputElement;
      expect(qtyInput.value).toBe('2');
      expect(cartService.addItem).not.toHaveBeenCalled();

      // Customer adds product explicitly once and CartContext synchronizes
      vi.mocked(cartService.addItem).mockResolvedValue({
        items: [
          {
            id: 55,
            productId: 4,
            productName: PRODUCT_FOUR.name,
            productSlug: PRODUCT_FOUR.slug,
            productImageUrl: PRODUCT_FOUR.imageUrl,
            unitPrice: 1299,
            quantity: 2,
            lineTotal: 2598,
            stockQuantity: 8,
            available: true,
            availabilityMessage: null,
          },
        ],
        totalItems: 2,
        subtotalAmount: 2598,
        estimatedShippingAmount: 0,
        estimatedTotalAmount: 2598,
        hasUnavailableItems: false,
      });

      fireEvent.click(screen.getByRole('button', { name: /add to bag/i }));

      expect(await screen.findByText(/added 2 × handwoven table runner/i)).toBeInTheDocument();
      expect(cartService.addItem).toHaveBeenCalledTimes(1);
      expect(cartService.addItem).toHaveBeenCalledWith({ productId: 4, quantity: 2 });
    });

    it('rejects external redirect destinations on login', async () => {
      vi.mocked(authService.login).mockResolvedValue({
        accessToken: 'jwt-customer-token',
        tokenType: 'Bearer',
        expiresInMs: 86400000,
        user: CUSTOMER_USER,
      });

      renderAuthApp('/login?redirect=https://evil.example.com/steal');

      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'ananya@example.com' },
      });
      fireEvent.change(screen.getByLabelText(/^password$/i), {
        target: { value: 'SecretPass1' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

      expect(await screen.findByText('Home Page')).toBeInTheDocument();
      expect(screen.getByTestId('current-location')).toHaveTextContent('/');
    });
  });

  describe('RegisterPage', () => {
    it('validates fields and password confirmation client-side', async () => {
      renderAuthApp('/register');

      fireEvent.change(screen.getByLabelText(/full name/i), {
        target: { value: 'A' },
      });
      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'not-an-email' },
      });
      fireEvent.change(screen.getByLabelText(/^password$/i), {
        target: { value: 'weak' },
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'different' },
      });

      fireEvent.click(screen.getByRole('button', { name: /create account/i }));

      expect(
        await screen.findByText(/full name must be between 2 and 120 characters/i),
      ).toBeInTheDocument();
      expect(screen.getByText(/must be a valid email address/i)).toBeInTheDocument();
      expect(screen.getByText(/password must be between 8 and 100 characters/i)).toBeInTheDocument();
      expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
      expect(authService.register).not.toHaveBeenCalled();
    });

    it('surfaces duplicate email 409 error from backend', async () => {
      vi.mocked(authService.register).mockRejectedValue(
        makeAxiosError(409, 'Email address is already registered'),
      );

      renderAuthApp('/register');

      fireEvent.change(screen.getByLabelText(/full name/i), {
        target: { value: 'Ananya Sharma' },
      });
      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'ananya@example.com' },
      });
      fireEvent.change(screen.getByLabelText(/^password$/i), {
        target: { value: 'StrongPass1' },
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'StrongPass1' },
      });
      fireEvent.click(screen.getByRole('button', { name: /create account/i }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        /email address is already registered/i,
      );
      expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    });

    it('registers successfully, updates AuthContext when token is issued, and preserves redirect', async () => {
      vi.mocked(authService.register).mockResolvedValue({
        accessToken: 'jwt-new-user',
        tokenType: 'Bearer',
        expiresInMs: 86400000,
        user: CUSTOMER_USER,
      });

      renderAuthApp('/register?redirect=%2Fproducts%2F4%3Fqty%3D3');

      fireEvent.change(screen.getByLabelText(/full name/i), {
        target: { value: 'Ananya Sharma' },
      });
      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'ananya@example.com' },
      });
      fireEvent.change(screen.getByLabelText(/^password$/i), {
        target: { value: 'StrongPass1' },
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'StrongPass1' },
      });
      fireEvent.click(screen.getByRole('button', { name: /create account/i }));

      expect(await screen.findByRole('heading', { name: /handwoven table runner/i })).toBeInTheDocument();
      expect(authService.register).toHaveBeenCalledWith({
        fullName: 'Ananya Sharma',
        email: 'ananya@example.com',
        password: 'StrongPass1',
      });
      expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('jwt-new-user');
      expect((screen.getByLabelText(/^quantity$/i) as HTMLInputElement).value).toBe('3');
    });

    it('shows confirmation prompt awaiting sign-in if API omits access token on register', async () => {
      vi.mocked(authService.register).mockResolvedValue({
        accessToken: '',
        tokenType: 'Bearer',
        expiresInMs: 0,
        user: CUSTOMER_USER,
      });

      renderAuthApp('/register');

      fireEvent.change(screen.getByLabelText(/full name/i), {
        target: { value: 'Ananya Sharma' },
      });
      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'ananya@example.com' },
      });
      fireEvent.change(screen.getByLabelText(/^password$/i), {
        target: { value: 'StrongPass1' },
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'StrongPass1' },
      });
      fireEvent.click(screen.getByRole('button', { name: /create account/i }));

      expect(await screen.findByText(/account created successfully/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /proceed to sign in/i })).toHaveAttribute(
        'href',
        '/login',
      );
      expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    });
  });

  describe('Session Restoration, Expiry, Logout & Protected Routes', () => {
    it('restores valid session on load and supports logout', async () => {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, 'valid-stored-jwt');
      vi.mocked(authService.me).mockResolvedValue(CUSTOMER_USER);
      vi.mocked(cartService.getCart).mockResolvedValue({
        items: [],
        totalItems: 3,
        subtotalAmount: 0,
        estimatedShippingAmount: 0,
        estimatedTotalAmount: 0,
        hasUnavailableItems: false,
      });

      renderAuthApp('/');

      expect(await screen.findByText('Ananya Sharma')).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /sign out/i }));

      await waitFor(() => {
        expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
        expect(screen.queryByText('Ananya Sharma')).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: /sign in/i })).toBeInTheDocument();
      });
    });

    it('clears invalid/expired tokens during session hydration or unauthorized event', async () => {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, 'expired-jwt');
      vi.mocked(authService.me).mockRejectedValue(makeAxiosError(401, 'Token expired'));

      renderAuthApp('/login');

      await waitFor(() => {
        expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
      });
      expect(screen.getByRole('heading', { name: /sign in to morrow market/i })).toBeInTheDocument();

      // Now simulate an active session receiving a 401 UNAUTHORIZED_EVENT mid-session
      cleanup();
      window.localStorage.setItem(TOKEN_STORAGE_KEY, 'active-jwt');
      vi.mocked(authService.me).mockResolvedValue(CUSTOMER_USER);
      renderAuthApp('/');
      expect(await screen.findByText('Ananya Sharma')).toBeInTheDocument();

      act(() => {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
        window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
      });

      await waitFor(() => {
        expect(screen.queryByText('Ananya Sharma')).not.toBeInTheDocument();
      });
    });

    it('redirects unauthenticated customer away from protected /cart route and preserves return path', async () => {
      renderAuthApp('/cart');

      expect(
        await screen.findByRole('heading', { name: /sign in to morrow market/i }),
      ).toBeInTheDocument();
      expect(screen.getByText(/sign in to continue back to your selected item/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /create an account/i })).toHaveAttribute(
        'href',
        '/register?redirect=%2Fcart',
      );
    });

    it('allows authenticated customer onto protected /cart route', async () => {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, 'valid-jwt');
      vi.mocked(authService.me).mockResolvedValue(CUSTOMER_USER);

      renderAuthApp('/cart');

      expect(await screen.findByText('Protected Bag Page')).toBeInTheDocument();
    });

    it('keeps a single <main> landmark when MainLayout wraps a role-restricted route', async () => {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, 'admin-jwt');
      vi.mocked(authService.me).mockResolvedValue({
        ...CUSTOMER_USER,
        id: 1,
        email: 'admin@morrowmarket.in',
        fullName: 'Test Store Admin',
        role: 'ADMIN',
      });

      render(
        <AuthProvider>
          <CartProvider>
            <MemoryRouter initialEntries={['/cart']}>
              <Routes>
                <Route
                  path="/cart"
                  element={
                    <MainLayout>
                      <ProtectedRoute requiredRole="CUSTOMER">
                        <div>Customer Bag</div>
                      </ProtectedRoute>
                    </MainLayout>
                  }
                />
              </Routes>
            </MemoryRouter>
          </CartProvider>
        </AuthProvider>,
      );

      expect(await screen.findByRole('heading', { name: /access restricted/i })).toBeInTheDocument();
      expect(screen.getAllByRole('main')).toHaveLength(1);
    });
  });

  describe('Navbar responsive polish and search consistency', () => {
    it('prevents wrapping on signed-in nav controls and collapses consistently below lg', async () => {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, 'valid-jwt');
      vi.mocked(authService.me).mockResolvedValue(CUSTOMER_USER);

      renderAuthApp('/');

      await screen.findByText('Ananya Sharma');
      const shopAllLink = screen.getByRole('link', { name: 'Shop All' });
      const bagLink = screen.getByRole('link', { name: /bag/i });
      const menuButton = screen.getByRole('button', { name: /menu/i });

      expect(shopAllLink).toHaveClass('whitespace-nowrap');
      expect(bagLink).toHaveClass('whitespace-nowrap', 'shrink-0');
      expect(menuButton).toHaveClass('lg:hidden');
      expect(shopAllLink.closest('ul')).toHaveClass('hidden', 'lg:flex');
    });

    it('keeps global header search consistent between / and /products and synced with URL query', async () => {
      function StorefrontProbe() {
        const location = useLocation();
        return (
          <MainLayout>
            <div data-testid="probe-url">{location.pathname + location.search}</div>
          </MainLayout>
        );
      }

      render(
        <AuthProvider>
          <CartProvider>
            <MemoryRouter initialEntries={['/']}>
              <Routes>
                <Route path="/" element={<StorefrontProbe />} />
                <Route path="/products" element={<StorefrontProbe />} />
              </Routes>
            </MemoryRouter>
          </CartProvider>
        </AuthProvider>,
      );

      const headerSearch = (await screen.findByLabelText(/search morrow market goods/i)) as HTMLInputElement;
      expect(headerSearch.closest('form')).toHaveClass('hidden', 'lg:flex');

      fireEvent.change(headerSearch, { target: { value: 'Lamp' } });
      fireEvent.submit(headerSearch.closest('form')!);

      expect(await screen.findByTestId('probe-url')).toHaveTextContent('/products?q=Lamp');
      expect(
        (screen.getByLabelText(/search morrow market goods/i) as HTMLInputElement).value,
      ).toBe('Lamp');

      // Navigating back home resets transient catalog search
      fireEvent.click(screen.getByRole('link', { name: 'Home' }));
      expect(await screen.findByTestId('probe-url')).toHaveTextContent('/');
      expect(
        (screen.getByLabelText(/search morrow market goods/i) as HTMLInputElement).value,
      ).toBe('');
    });
  });
});
