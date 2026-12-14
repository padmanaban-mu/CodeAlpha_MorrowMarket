import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { AdminLayout } from '../components/layout/AdminLayout';
import { ProtectedRoute } from '../components/routes/ProtectedRoute';
import { AdminProductsPage } from '../pages/AdminProductsPage';
import { AdminProductFormPage } from '../pages/AdminProductFormPage';
import { TOKEN_STORAGE_KEY } from '../services/apiClient';
import { authService } from '../services/authService';
import { adminService } from '../services/adminService';
import { cartService } from '../services/cartService';
import type { Category, Product } from '../types/product';

vi.mock('../services/authService', () => ({
  authService: {
    me: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
  },
}));

vi.mock('../services/adminService', () => ({
  adminService: {
    getDashboard: vi.fn(),
    getAdminCategories: vi.fn(),
    getProducts: vi.fn(),
    getProductById: vi.fn(),
    createProduct: vi.fn(),
    updateProduct: vi.fn(),
    updateProductAvailability: vi.fn(),
    deleteProduct: vi.fn(),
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

const ADMIN_USER = {
  id: 1,
  fullName: 'Store Admin',
  email: 'admin@test.local',
  role: 'ADMIN' as const,
};

const CUSTOMER_USER = {
  id: 2,
  fullName: 'Customer User',
  email: 'customer@example.com',
  role: 'CUSTOMER' as const,
};

const CATEGORIES: Category[] = [
  { id: 1, name: 'Electronics', slug: 'electronics', description: 'Tech' },
  { id: 3, name: 'Home & Living', slug: 'home-living', description: 'Living' },
];

const LAMP_PRODUCT: Product = {
  id: 4,
  name: 'Minimalist LED Desk Lamp',
  slug: 'minimalist-led-desk-lamp',
  sku: 'HOM-3001',
  description: 'Warm anodized aluminum desk lamp with dimmer.',
  price: 1499,
  stockQuantity: 30,
  imageUrl: 'https://example.com/lamp.jpg',
  active: true,
  inStock: true,
  category: CATEGORIES[1],
  createdAt: '2026-12-10T00:00:00Z',
};

const INACTIVE_KEYBOARD: Product = {
  id: 2,
  name: 'Mechanical Keyboard Pro',
  slug: 'mechanical-keyboard-pro',
  sku: 'ELC-1002',
  description: 'Compact 75% keyboard.',
  price: 3499,
  stockQuantity: 0,
  imageUrl: null,
  active: false,
  inStock: false,
  category: CATEGORIES[0],
  createdAt: '2026-12-09T00:00:00Z',
};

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

function renderAdminProducts(
  initialPath = '/admin/products',
  mode: 'unauthenticated' | 'customer' | 'admin' = 'admin',
) {
  if (mode === 'unauthenticated') {
    window.localStorage.clear();
  } else if (mode === 'customer') {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'customer-token');
    vi.mocked(authService.me).mockResolvedValue(CUSTOMER_USER);
    vi.mocked(cartService.getCart).mockResolvedValue({
      items: [],
      totalItems: 0,
      subtotalAmount: 0,
      estimatedShippingAmount: 0,
      estimatedTotalAmount: 0,
      hasUnavailableItems: false,
    });
  } else {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'admin-token');
    vi.mocked(authService.me).mockResolvedValue(ADMIN_USER);
  }

  return render(
    <AuthProvider>
      <CartProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route
              path="/admin"
              element={
                <ProtectedRoute requiredRole="ADMIN">
                  <AdminLayout>
                    <Outlet />
                  </AdminLayout>
                </ProtectedRoute>
              }
            >
              <Route path="products" element={<AdminProductsPage />} />
              <Route path="products/new" element={<AdminProductFormPage />} />
              <Route path="products/:id/edit" element={<AdminProductFormPage />} />
            </Route>
            <Route path="/login" element={<LoginRedirectInspector />} />
          </Routes>
        </MemoryRouter>
      </CartProvider>
    </AuthProvider>,
  );
}

describe('Stage H — Admin Product Management', () => {
  beforeEach(() => {
    cleanup();
    vi.resetAllMocks();
    window.localStorage.clear();
    vi.mocked(adminService.getAdminCategories).mockResolvedValue(CATEGORIES);
  });

  it('redirects unauthenticated access and rejects CUSTOMER role access', async () => {
    renderAdminProducts('/admin/products', 'unauthenticated');
    expect(await screen.findByRole('heading', { name: /login page/i })).toBeInTheDocument();
    expect(screen.getByTestId('redirect-url')).toHaveTextContent('/login?redirect=%2Fadmin%2Fproducts');
    expect(adminService.getProducts).not.toHaveBeenCalled();

    cleanup();
    renderAdminProducts('/admin/products', 'customer');
    expect(await screen.findByText(/access restricted/i)).toBeInTheDocument();
    expect(adminService.getProducts).not.toHaveBeenCalled();
  });

  it('shows loading state, error retry, and renders paginated product list', async () => {
    vi.mocked(adminService.getProducts)
      .mockRejectedValueOnce(makeAxiosError(500, 'Catalog backend offline'))
      .mockResolvedValueOnce({
        content: [LAMP_PRODUCT, INACTIVE_KEYBOARD],
        page: 0,
        size: 10,
        totalElements: 12,
        totalPages: 2,
        first: true,
        last: false,
      })
      .mockResolvedValueOnce({
        content: [INACTIVE_KEYBOARD],
        page: 1,
        size: 10,
        totalElements: 12,
        totalPages: 2,
        first: false,
        last: true,
      });

    renderAdminProducts('/admin/products', 'admin');

    expect(await screen.findByText(/unable to load products/i)).toBeInTheDocument();
    expect(screen.getByText(/catalog backend offline/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    expect(await screen.findByText('Minimalist LED Desk Lamp')).toBeInTheDocument();
    expect(screen.getByText('HOM-3001')).toBeInTheDocument();
    expect(screen.getByText('₹1,499.00')).toBeInTheDocument();
    expect(screen.getByText('30 units')).toBeInTheDocument();
    expect(screen.getByText('Mechanical Keyboard Pro')).toBeInTheDocument();
    expect(screen.getByText('0 units')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /next/i }));

    await waitFor(() => {
      expect(adminService.getProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, size: 10 }),
      );
    });
  });

  it('triggers search, category, availability filters, and empty-filter reset', async () => {
    vi.mocked(adminService.getProducts)
      .mockResolvedValueOnce({
        content: [LAMP_PRODUCT],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      })
      .mockResolvedValueOnce({
        content: [],
        page: 0,
        size: 10,
        totalElements: 0,
        totalPages: 0,
        first: true,
        last: true,
      })
      .mockResolvedValue({
        content: [LAMP_PRODUCT],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      });

    renderAdminProducts('/admin/products', 'admin');

    expect(await screen.findByText('Minimalist LED Desk Lamp')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/search catalog/i), { target: { value: 'Lamp' } });
    fireEvent.submit(screen.getByRole('button', { name: /^search$/i }).closest('form')!);

    expect(await screen.findByText(/no matching products/i)).toBeInTheDocument();
    expect(adminService.getProducts).toHaveBeenCalledWith(
      expect.objectContaining({ q: 'Lamp', page: 0 }),
    );

    fireEvent.change(screen.getByLabelText(/^category$/i), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText(/^availability$/i), { target: { value: 'inactive' } });

    await waitFor(() => {
      expect(adminService.getProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ categoryId: 3, active: false, page: 0 }),
      );
    });
  });

  it('validates product creation, handles duplicate SKU 409 conflict, and creates product cleanly', async () => {
    vi.mocked(adminService.createProduct)
      .mockRejectedValueOnce(makeAxiosError(409, "Product with SKU 'HOM-9001' already exists"))
      .mockResolvedValueOnce({
        ...LAMP_PRODUCT,
        id: 99,
        name: 'Stoneware Carafe',
        sku: 'HOM-9001',
      });
    vi.mocked(adminService.getProducts).mockResolvedValue({
      content: [
        {
          ...LAMP_PRODUCT,
          id: 99,
          name: 'Stoneware Carafe',
          sku: 'HOM-9001',
        },
      ],
      page: 0,
      size: 10,
      totalElements: 1,
      totalPages: 1,
      first: true,
      last: true,
    });

    renderAdminProducts('/admin/products/new', 'admin');

    const submitBtn = await screen.findByRole('button', { name: /create product/i });
    fireEvent.click(submitBtn);

    expect(await screen.findByText(/product name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/sku is required/i)).toBeInTheDocument();
    expect(screen.getByText(/please select a category/i)).toBeInTheDocument();
    expect(adminService.createProduct).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/product name/i), {
      target: { value: 'Stoneware Carafe' },
    });
    fireEvent.change(screen.getByLabelText(/^sku/i), { target: { value: 'HOM-9001' } });
    fireEvent.change(screen.getByLabelText(/^category/i), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText(/price \(inr\)/i), { target: { value: '1250.00' } });
    fireEvent.change(screen.getByLabelText(/stock quantity/i), { target: { value: '15' } });
    fireEvent.change(screen.getByLabelText(/^description/i), {
      target: { value: 'Hand-glazed stoneware water carafe.' },
    });
    fireEvent.change(screen.getByLabelText(/image url/i), {
      target: { value: 'https://example.com/carafe.jpg' },
    });

    // First submit gets 409 duplicate SKU -> preserves form values & displays error
    fireEvent.click(screen.getByRole('button', { name: /create product/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/hom-9001/i);
    expect((screen.getByLabelText(/product name/i) as HTMLInputElement).value).toBe(
      'Stoneware Carafe',
    );

    // Fix & submit again -> navigates back to /admin/products
    fireEvent.click(screen.getByRole('button', { name: /create product/i }));

    expect(await screen.findByRole('heading', { name: /product management/i })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/created "stoneware carafe"/i);
    expect(adminService.createProduct).toHaveBeenLastCalledWith({
      name: 'Stoneware Carafe',
      slug: '',
      sku: 'HOM-9001',
      categoryId: 3,
      description: 'Hand-glazed stoneware water carafe.',
      price: 1250,
      stockQuantity: 15,
      imageUrl: 'https://example.com/carafe.jpg',
      active: true,
    });
  });

  it('prefills existing fields on edit and preserves unmodified values on save', async () => {
    vi.mocked(adminService.getProductById).mockResolvedValue(LAMP_PRODUCT);
    vi.mocked(adminService.updateProduct).mockResolvedValue({
      ...LAMP_PRODUCT,
      price: 1699,
    });
    vi.mocked(adminService.getProducts).mockResolvedValue({
      content: [{ ...LAMP_PRODUCT, price: 1699 }],
      page: 0,
      size: 10,
      totalElements: 1,
      totalPages: 1,
      first: true,
      last: true,
    });

    renderAdminProducts('/admin/products/4/edit', 'admin');

    const priceInput = (await screen.findByLabelText(/price \(inr\)/i)) as HTMLInputElement;
    expect(priceInput.value).toBe('1499');
    expect((screen.getByLabelText(/product name/i) as HTMLInputElement).value).toBe(
      'Minimalist LED Desk Lamp',
    );
    expect((screen.getByLabelText(/^category/i) as HTMLSelectElement).value).toBe('3');

    fireEvent.change(priceInput, { target: { value: '1699' } });
    fireEvent.click(screen.getByRole('button', { name: /save product changes/i }));

    await waitFor(() => {
      expect(adminService.updateProduct).toHaveBeenCalledWith(4, {
        name: LAMP_PRODUCT.name,
        slug: LAMP_PRODUCT.slug,
        sku: LAMP_PRODUCT.sku,
        categoryId: LAMP_PRODUCT.category.id,
        description: LAMP_PRODUCT.description,
        price: 1699,
        stockQuantity: LAMP_PRODUCT.stockQuantity,
        imageUrl: LAMP_PRODUCT.imageUrl,
        active: LAMP_PRODUCT.active,
      });
    });
  });

  it('toggles availability and soft-deletes product after confirmation dialog', async () => {
    vi.mocked(adminService.getProducts)
      .mockResolvedValueOnce({
        content: [LAMP_PRODUCT],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      })
      .mockResolvedValueOnce({
        content: [{ ...LAMP_PRODUCT, active: false }],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      })
      .mockResolvedValueOnce({
        content: [],
        page: 0,
        size: 10,
        totalElements: 0,
        totalPages: 0,
        first: true,
        last: true,
      });

    vi.mocked(adminService.updateProductAvailability).mockResolvedValue({
      ...LAMP_PRODUCT,
      active: false,
    });
    vi.mocked(adminService.deleteProduct).mockResolvedValue(undefined);

    renderAdminProducts('/admin/products', 'admin');

    const toggleBtn = await screen.findByRole('button', {
      name: /deactivate minimalist led desk lamp/i,
    });
    fireEvent.click(toggleBtn);

    await waitFor(() => {
      expect(adminService.updateProductAvailability).toHaveBeenCalledWith(4, false);
      expect(screen.getByRole('status')).toHaveTextContent(/inactive/i);
    });

    // Click Delete -> abort safely -> confirm soft delete
    fireEvent.click(screen.getByRole('button', { name: /delete minimalist led desk lamp/i }));
    expect(
      await screen.findByRole('heading', { name: /remove minimalist led desk lamp\?/i }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /keep product/i }));
    expect(adminService.deleteProduct).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /delete minimalist led desk lamp/i }));
    fireEvent.click(await screen.findByRole('button', { name: /yes, remove product/i }));

    await waitFor(() => {
      expect(adminService.deleteProduct).toHaveBeenCalledWith(4);
      expect(screen.getByText(/no catalog products found/i)).toBeInTheDocument();
    });
  });
});
