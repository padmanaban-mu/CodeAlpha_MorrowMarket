import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { AdminLayout } from '../components/layout/AdminLayout';
import { ProtectedRoute } from '../components/routes/ProtectedRoute';
import { AdminCategoriesPage } from '../pages/AdminCategoriesPage';
import { AdminProductFormPage } from '../pages/AdminProductFormPage';
import { TOKEN_STORAGE_KEY } from '../services/apiClient';
import { authService } from '../services/authService';
import { adminService } from '../services/adminService';
import { cartService } from '../services/cartService';
import type { Category } from '../types/product';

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
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    deleteCategory: vi.fn(),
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

const HOME_LIVING: Category = {
  id: 3,
  name: 'Home & Living',
  slug: 'home-living',
  description: 'Desk lamps and everyday objects.',
};

const CERAMICS: Category = {
  id: 5,
  name: 'Ceramics',
  slug: 'ceramics',
  description: 'Wheel-thrown tableware.',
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

function renderAdminCategories(
  initialPath = '/admin/categories',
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
              <Route path="categories" element={<AdminCategoriesPage />} />
              <Route path="products" element={<div>Admin Products Listing</div>} />
              <Route path="products/new" element={<AdminProductFormPage />} />
            </Route>
            <Route path="/login" element={<LoginRedirectInspector />} />
          </Routes>
        </MemoryRouter>
      </CartProvider>
    </AuthProvider>,
  );
}

describe('Stage I — Admin Category Management', () => {
  beforeEach(() => {
    cleanup();
    vi.resetAllMocks();
    window.localStorage.clear();
  });

  it('requires ADMIN authentication on /admin/categories', async () => {
    renderAdminCategories('/admin/categories', 'unauthenticated');
    expect(await screen.findByRole('heading', { name: /login page/i })).toBeInTheDocument();
    expect(screen.getByTestId('redirect-url')).toHaveTextContent(
      '/login?redirect=%2Fadmin%2Fcategories',
    );
    expect(adminService.getAdminCategories).not.toHaveBeenCalled();

    cleanup();
    renderAdminCategories('/admin/categories', 'customer');
    expect(await screen.findByText(/access restricted/i)).toBeInTheDocument();
    expect(adminService.getAdminCategories).not.toHaveBeenCalled();
  });

  it('handles loading, error retry, and empty category state cleanly', async () => {
    vi.mocked(adminService.getAdminCategories)
      .mockRejectedValueOnce(makeAxiosError(500, 'Category service offline'))
      .mockResolvedValueOnce([]);

    renderAdminCategories('/admin/categories', 'admin');

    expect(await screen.findByText(/unable to load categories/i)).toBeInTheDocument();
    expect(screen.getByText(/category service offline/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    expect(await screen.findByText(/no categories found/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add category/i })).toBeInTheDocument();
  });

  it('validates, handles duplicate conflict, creates, and edits categories', async () => {
    vi.mocked(adminService.getAdminCategories)
      .mockResolvedValueOnce([HOME_LIVING])
      .mockResolvedValueOnce([CERAMICS, HOME_LIVING])
      .mockResolvedValueOnce([{ ...CERAMICS, name: 'Studio Ceramics' }, HOME_LIVING]);

    vi.mocked(adminService.createCategory)
      .mockRejectedValueOnce(makeAxiosError(409, "Category with name 'Ceramics' already exists"))
      .mockResolvedValueOnce(CERAMICS);

    vi.mocked(adminService.updateCategory).mockResolvedValue({
      ...CERAMICS,
      name: 'Studio Ceramics',
    });

    renderAdminCategories('/admin/categories', 'admin');

    expect(await screen.findByText('Home & Living')).toBeInTheDocument();
    expect(screen.getByText('/home-living')).toBeInTheDocument();

    // Open New Category form & verify client validation
    fireEvent.click(screen.getByRole('button', { name: /new category/i }));
    fireEvent.click(screen.getByRole('button', { name: /create category/i }));
    expect(await screen.findByText(/category name is required/i)).toBeInTheDocument();
    expect(adminService.createCategory).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/category name/i), { target: { value: 'Ceramics' } });
    fireEvent.change(screen.getByLabelText(/url slug/i), { target: { value: 'Bad Slug!' } });
    fireEvent.click(screen.getByRole('button', { name: /create category/i }));
    expect(
      await screen.findByText(/slug must contain only lowercase letters, numbers, and hyphens/i),
    ).toBeInTheDocument();
    expect(adminService.createCategory).not.toHaveBeenCalled();

    // Clear invalid slug so backend derives it, trigger duplicate 409 then retry create
    fireEvent.change(screen.getByLabelText(/url slug/i), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/description/i), {
      target: { value: 'Wheel-thrown tableware.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create category/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/already exists/i);
    expect((screen.getByLabelText(/category name/i) as HTMLInputElement).value).toBe('Ceramics');

    fireEvent.click(screen.getByRole('button', { name: /create category/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/created category "ceramics"/i);
    expect(screen.getByText('Ceramics')).toBeInTheDocument();

    // Edit category -> prefilled values
    fireEvent.click(screen.getByRole('button', { name: /edit ceramics/i }));
    expect((screen.getByLabelText(/category name/i) as HTMLInputElement).value).toBe('Ceramics');
    expect((screen.getByLabelText(/url slug/i) as HTMLInputElement).value).toBe('ceramics');

    fireEvent.change(screen.getByLabelText(/category name/i), {
      target: { value: 'Studio Ceramics' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save category changes/i }));

    await waitFor(() => {
      expect(adminService.updateCategory).toHaveBeenCalledWith(5, {
        name: 'Studio Ceramics',
        slug: 'ceramics',
        description: 'Wheel-thrown tableware.',
      });
      expect(screen.getByText('Studio Ceramics')).toBeInTheDocument();
    });
  });

  it('displays 409 conflict safely when deleting a category with assigned products, and deletes empty category after confirmation', async () => {
    vi.mocked(adminService.getAdminCategories)
      .mockResolvedValueOnce([HOME_LIVING, CERAMICS])
      .mockResolvedValueOnce([HOME_LIVING]);

    vi.mocked(adminService.deleteCategory)
      .mockRejectedValueOnce(
        makeAxiosError(
          409,
          "Cannot delete category 'Home & Living' because products are assigned to it",
        ),
      )
      .mockResolvedValueOnce(undefined);

    renderAdminCategories('/admin/categories', 'admin');

    expect(await screen.findByText('Home & Living')).toBeInTheDocument();

    // Confirm modal opens and aborts cleanly on Keep category
    fireEvent.click(screen.getByRole('button', { name: /delete home & living/i }));
    expect(await screen.findByRole('heading', { name: /delete home & living\?/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /keep category/i }));
    expect(adminService.deleteCategory).not.toHaveBeenCalled();

    // Try deleting category with products -> 409 conflict alert + Review products link
    fireEvent.click(screen.getByRole('button', { name: /delete home & living/i }));
    fireEvent.click(await screen.findByRole('button', { name: /yes, delete category/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/products are assigned to it/i);
    expect(screen.getByRole('link', { name: /review products/i })).toHaveAttribute(
      'href',
      '/admin/products',
    );
    expect(screen.getByText('Home & Living')).toBeInTheDocument();

    // Delete empty Ceramics category -> succeeds and refreshes list
    fireEvent.click(screen.getByRole('button', { name: /delete ceramics/i }));
    fireEvent.click(await screen.findByRole('button', { name: /yes, delete category/i }));

    await waitFor(() => {
      expect(adminService.deleteCategory).toHaveBeenCalledWith(5);
      expect(screen.queryByText('Ceramics')).not.toBeInTheDocument();
    });
  });

  it('exposes latest backend categories in AdminProductFormPage select options', async () => {
    vi.mocked(adminService.getAdminCategories).mockResolvedValue([HOME_LIVING, CERAMICS]);

    renderAdminCategories('/admin/products/new', 'admin');

    const categorySelect = await screen.findByLabelText(/^category/i);
    expect(categorySelect).toContainElement(screen.getByRole('option', { name: 'Ceramics' }));
    expect(categorySelect).toContainElement(screen.getByRole('option', { name: 'Home & Living' }));
  });
});
