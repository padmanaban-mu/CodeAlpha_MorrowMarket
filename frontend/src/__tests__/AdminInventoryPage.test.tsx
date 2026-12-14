import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { AdminLayout } from '../components/layout/AdminLayout';
import { ProtectedRoute } from '../components/routes/ProtectedRoute';
import { AdminInventoryPage } from '../pages/AdminInventoryPage';
import { TOKEN_STORAGE_KEY } from '../services/apiClient';
import { authService } from '../services/authService';
import { adminService } from '../services/adminService';
import { cartService } from '../services/cartService';
import type { AdminInventoryResponse, InventoryItemResponse } from '../types/admin';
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
    getInventory: vi.fn(),
    updateProductStock: vi.fn(),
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
  { id: 3, name: 'Home & Living', slug: 'home-living', description: 'Home' },
];

const OUT_OF_STOCK_ITEM: InventoryItemResponse = {
  productId: 2,
  sku: 'ELC-1002',
  name: 'Mechanical Keyboard Pro',
  categoryName: 'Electronics',
  price: 3499,
  stockQuantity: 0,
  active: false,
  stockStatus: 'OUT_OF_STOCK',
  updatedAt: '2026-12-14T02:00:00Z',
};

const LOW_STOCK_ITEM: InventoryItemResponse = {
  productId: 4,
  sku: 'HOM-3001',
  name: 'Minimalist LED Desk Lamp',
  categoryName: 'Home & Living',
  price: 1499,
  stockQuantity: 4,
  active: true,
  stockStatus: 'LOW_STOCK',
  updatedAt: '2026-12-14T02:00:00Z',
};

const IN_STOCK_ITEM: InventoryItemResponse = {
  productId: 5,
  sku: 'HOM-3002',
  name: 'Insulated Stainless Steel Bottle',
  categoryName: 'Home & Living',
  price: 799,
  stockQuantity: 45,
  active: true,
  stockStatus: 'IN_STOCK',
  updatedAt: '2026-12-14T02:00:00Z',
};

const INVENTORY_RESPONSE: AdminInventoryResponse = {
  lowStockThreshold: 5,
  totalProducts: 6,
  lowStockProducts: 1,
  outOfStockProducts: 1,
  items: {
    content: [OUT_OF_STOCK_ITEM, LOW_STOCK_ITEM, IN_STOCK_ITEM],
    page: 0,
    size: 20,
    totalElements: 3,
    totalPages: 1,
    first: true,
    last: true,
  },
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

function renderAdminInventory(mode: 'unauthenticated' | 'customer' | 'admin' = 'admin') {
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
        <MemoryRouter initialEntries={['/admin/inventory']}>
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
              <Route path="inventory" element={<AdminInventoryPage />} />
            </Route>
            <Route path="/login" element={<LoginRedirectInspector />} />
          </Routes>
        </MemoryRouter>
      </CartProvider>
    </AuthProvider>,
  );
}

describe('Stage J — Admin Inventory Management', () => {
  beforeEach(() => {
    cleanup();
    vi.resetAllMocks();
    window.localStorage.clear();
    vi.mocked(adminService.getAdminCategories).mockResolvedValue(CATEGORIES);
  });

  it('requires ADMIN authentication on /admin/inventory', async () => {
    renderAdminInventory('unauthenticated');
    expect(await screen.findByRole('heading', { name: /login page/i })).toBeInTheDocument();
    expect(screen.getByTestId('redirect-url')).toHaveTextContent(
      '/login?redirect=%2Fadmin%2Finventory',
    );
    expect(adminService.getInventory).not.toHaveBeenCalled();

    cleanup();
    renderAdminInventory('customer');
    expect(await screen.findByText(/access restricted/i)).toBeInTheDocument();
    expect(adminService.getInventory).not.toHaveBeenCalled();
  });

  it('renders loading, API error retry, KPI threshold, and distinct stock & inactive indicators', async () => {
    vi.mocked(adminService.getInventory)
      .mockRejectedValueOnce(makeAxiosError(500, 'Inventory endpoint offline'))
      .mockResolvedValueOnce(INVENTORY_RESPONSE);

    renderAdminInventory('admin');

    expect(await screen.findByText(/unable to load inventory/i)).toBeInTheDocument();
    expect(screen.getByText(/inventory endpoint offline/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    expect(await screen.findByText(/between 1 and 5 units/i)).toBeInTheDocument();
    expect(screen.getByText('Mechanical Keyboard Pro')).toBeInTheDocument();
    expect(screen.getByText('Out of stock')).toBeInTheDocument();
    expect(screen.getByText('Inactive product')).toBeInTheDocument();
    expect(screen.getByText('Low stock')).toBeInTheDocument();
    expect(screen.getByText('In stock')).toBeInTheDocument();
  });

  it('applies backend search/category/stock filters and client-side availability filter', async () => {
    vi.mocked(adminService.getInventory).mockResolvedValue(INVENTORY_RESPONSE);

    renderAdminInventory('admin');

    expect(await screen.findByText('Minimalist LED Desk Lamp')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/search inventory/i), { target: { value: 'Lamp' } });
    fireEvent.submit(screen.getByRole('button', { name: /^search$/i }).closest('form')!);

    await waitFor(() => {
      expect(adminService.getInventory).toHaveBeenCalledWith(
        expect.objectContaining({ q: 'Lamp', page: 0, size: 20 }),
      );
    });

    fireEvent.change(screen.getByLabelText(/^category$/i), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText(/^stock status$/i), { target: { value: 'low' } });

    await waitFor(() => {
      expect(adminService.getInventory).toHaveBeenLastCalledWith(
        expect.objectContaining({ categoryId: 3, lowStockOnly: true, page: 0 }),
      );
    });

    // Client-side availability filter hides active products cleanly when inactive selected
    fireEvent.change(screen.getByLabelText(/^availability$/i), { target: { value: 'inactive' } });
    expect(screen.getByText('Mechanical Keyboard Pro')).toBeInTheDocument();
    expect(screen.queryByText('Minimalist LED Desk Lamp')).not.toBeInTheDocument();
  });

  it('supports exact stock update with duplicate submission guard and refreshes inventory', async () => {
    let resolveStock!: (value: InventoryItemResponse) => void;
    vi.mocked(adminService.getInventory)
      .mockResolvedValueOnce(INVENTORY_RESPONSE)
      .mockResolvedValueOnce({
        ...INVENTORY_RESPONSE,
        lowStockProducts: 0,
        items: {
          ...INVENTORY_RESPONSE.items,
          content: [
            OUT_OF_STOCK_ITEM,
            { ...LOW_STOCK_ITEM, stockQuantity: 25, stockStatus: 'IN_STOCK' },
            IN_STOCK_ITEM,
          ],
        },
      });
    vi.mocked(adminService.updateProductStock).mockReturnValue(
      new Promise<InventoryItemResponse>((resolve) => {
        resolveStock = resolve;
      }),
    );

    renderAdminInventory('admin');

    fireEvent.click(
      await screen.findByRole('button', { name: /update stock for minimalist led desk lamp/i }),
    );

    const qtyInput = screen.getByLabelText(/new stock quantity/i) as HTMLInputElement;
    expect(qtyInput.value).toBe('4');

    // Negative exact value blocked client-side
    fireEvent.change(qtyInput, { target: { value: '-5' } });
    const applyBtn = screen.getByRole('button', { name: /apply exact stock/i });
    fireEvent.click(applyBtn);
    expect(await screen.findByText(/whole number \(0 or greater\)/i)).toBeInTheDocument();
    expect(adminService.updateProductStock).not.toHaveBeenCalled();

    // Valid exact stock update + duplicate click guard
    fireEvent.change(qtyInput, { target: { value: '25' } });
    fireEvent.click(applyBtn);
    fireEvent.click(applyBtn);

    expect(adminService.updateProductStock).toHaveBeenCalledTimes(1);
    expect(adminService.updateProductStock).toHaveBeenCalledWith(4, { stockQuantity: 25 });
    expect(screen.getByRole('button', { name: /updating stock/i })).toBeDisabled();

    resolveStock({ ...LOW_STOCK_ITEM, stockQuantity: 25, stockStatus: 'IN_STOCK' });

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/to 25 units/i);
      expect(screen.getByText('25 units')).toBeInTheDocument();
    });
  });

  it('supports signed stock adjustment (+/-), prevents resulting negative stock, and surfaces backend errors without optimistic update', async () => {
    vi.mocked(adminService.getInventory)
      .mockResolvedValueOnce(INVENTORY_RESPONSE)
      .mockResolvedValueOnce({
        ...INVENTORY_RESPONSE,
        lowStockProducts: 0,
        items: {
          ...INVENTORY_RESPONSE.items,
          content: [
            OUT_OF_STOCK_ITEM,
            { ...LOW_STOCK_ITEM, stockQuantity: 9, stockStatus: 'IN_STOCK' },
            IN_STOCK_ITEM,
          ],
        },
      });
    vi.mocked(adminService.updateProductStock)
      .mockRejectedValueOnce(makeAxiosError(400, 'Stock quantity cannot be negative'))
      .mockResolvedValueOnce({ ...LOW_STOCK_ITEM, stockQuantity: 9, stockStatus: 'IN_STOCK' });

    renderAdminInventory('admin');

    fireEvent.click(
      await screen.findByRole('button', { name: /update stock for minimalist led desk lamp/i }),
    );
    fireEvent.click(screen.getByRole('radio', { name: /adjust stock/i }));

    const deltaInput = screen.getByLabelText(/signed stock adjustment/i);

    // Client-side guard blocks adjustment resulting in negative stock (4 + -10 = -6)
    fireEvent.change(deltaInput, { target: { value: '-10' } });
    fireEvent.click(screen.getByRole('button', { name: /apply adjustment/i }));
    expect(await screen.findByText(/resulting stock cannot be negative/i)).toBeInTheDocument();
    expect(adminService.updateProductStock).not.toHaveBeenCalled();

    // First API attempt returns backend 400 error -> modal stays open, list remains at 4 units
    fireEvent.change(deltaInput, { target: { value: '+5' } });
    expect(screen.getByText(/resulting stock preview: 4 → 9 units/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /apply adjustment/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/stock quantity cannot be negative/i);
    const tableRegion = screen.getByRole('region', {
      name: /catalog inventory stock levels/i,
    });
    expect(within(tableRegion).getByText('4 units')).toBeInTheDocument();

    // Second attempt succeeds -> updates cleanly via GET refresh
    fireEvent.click(screen.getByRole('button', { name: /apply adjustment/i }));

    await waitFor(() => {
      expect(adminService.updateProductStock).toHaveBeenLastCalledWith(4, { adjustment: 5 });
      expect(screen.getByText('9 units')).toBeInTheDocument();
    });
  });
});
