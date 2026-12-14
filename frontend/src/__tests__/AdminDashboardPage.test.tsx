import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { AdminLayout } from '../components/layout/AdminLayout';
import { ProtectedRoute } from '../components/routes/ProtectedRoute';
import { AdminDashboardPage } from '../pages/AdminDashboardPage';
import { TOKEN_STORAGE_KEY } from '../services/apiClient';
import { authService } from '../services/authService';
import { adminService } from '../services/adminService';
import { cartService } from '../services/cartService';
import type { AdminDashboardResponse } from '../types/admin';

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
  fullName: 'Store Administrator',
  email: 'admin@morrowmarket.test',
  role: 'ADMIN' as const,
};

const CUSTOMER_USER = {
  id: 9,
  fullName: 'Ananya Sharma',
  email: 'ananya@example.com',
  role: 'CUSTOMER' as const,
};

const DASHBOARD_DATA: AdminDashboardResponse = {
  totalProducts: 8,
  activeProducts: 6,
  outOfStockProducts: 1,
  lowStockProducts: 2,
  lowStockThreshold: 5,
  totalCustomers: 12,
  totalOrders: 18,
  ordersAwaitingProcessing: 4,
  totalRevenue: 42500,
  ordersByStatus: {
    PENDING: 2,
    CONFIRMED: 2,
    PROCESSING: 3,
    SHIPPED: 4,
    DELIVERED: 6,
    CANCELLED: 1,
  },
  recentOrders: [
    {
      id: 71,
      orderNumber: 'ORD-20261214-ADM01',
      customerId: 9,
      customerName: 'Ananya Sharma',
      customerEmail: 'ananya@example.com',
      status: 'PENDING',
      paymentMethod: 'SIMULATED_CARD',
      paymentStatus: 'PAID',
      totalAmount: 2998,
      createdAt: '2026-12-14T05:30:00Z',
      updatedAt: '2026-12-14T05:30:00Z',
    },
  ],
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

function renderAdminApp(mode: 'unauthenticated' | 'customer' | 'admin') {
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
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route
              path="/admin"
              element={
                <ProtectedRoute requiredRole="ADMIN">
                  <AdminLayout>
                    <AdminDashboardPage />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<LoginRedirectInspector />} />
            <Route path="/" element={<div>Storefront Home</div>} />
          </Routes>
        </MemoryRouter>
      </CartProvider>
    </AuthProvider>,
  );
}

describe('Stage G — AdminLayout & AdminDashboardPage', () => {
  beforeEach(() => {
    cleanup();
    vi.resetAllMocks();
    window.localStorage.clear();
  });

  it('redirects unauthenticated users from /admin to /login?redirect=%2Fadmin', async () => {
    renderAdminApp('unauthenticated');

    expect(await screen.findByRole('heading', { name: /login page/i })).toBeInTheDocument();
    expect(screen.getByTestId('redirect-url')).toHaveTextContent('/login?redirect=%2Fadmin');
    expect(adminService.getDashboard).not.toHaveBeenCalled();
  });

  it('denies CUSTOMER role users access to /admin inside a <main> landmark and never fetches admin metrics', async () => {
    renderAdminApp('customer');

    const main = await screen.findByRole('main');
    expect(
      within(main).getByRole('heading', { level: 1, name: /access restricted/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/admin console/i)).not.toBeInTheDocument();
    expect(adminService.getDashboard).not.toHaveBeenCalled();
  });

  it('shows loading state, renders all real dashboard metrics, recent orders, and supports refresh', async () => {
    let resolveDashboard!: (value: AdminDashboardResponse) => void;
    vi.mocked(adminService.getDashboard)
      .mockReturnValueOnce(
        new Promise<AdminDashboardResponse>((resolve) => {
          resolveDashboard = resolve;
        }),
      )
      .mockResolvedValueOnce({
        ...DASHBOARD_DATA,
        totalOrders: 19,
        totalRevenue: 43999,
      });

    renderAdminApp('admin');

    expect(await screen.findAllByText(/loading live store metrics/i)).not.toHaveLength(0);

    resolveDashboard(DASHBOARD_DATA);

    expect(await screen.findByRole('heading', { name: /^admin dashboard$/i })).toBeInTheDocument();
    expect(screen.getByText(/admin console/i)).toBeInTheDocument();
    expect(screen.getByText('Store Administrator')).toBeInTheDocument();

    // Primary KPI values
    expect(screen.getByText('₹42,500.00')).toBeInTheDocument();
    expect(screen.getByText(/out of 18 total orders/i)).toBeInTheDocument();
    expect(screen.getByText(/of 8 total products/i)).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();

    // Inventory health with threshold
    expect(screen.getByText(/low-stock products \(1–5\)/i)).toBeInTheDocument();
    expect(screen.getByText(/out-of-stock products \(0 units\)/i)).toBeInTheDocument();

    // Recent orders semantic table without broken links
    const tableRegion = screen.getByRole('region', {
      name: /recent customer orders sorted newest first/i,
    });
    expect(within(tableRegion).getByText('ORD-20261214-ADM01')).toBeInTheDocument();
    expect(within(tableRegion).getByText('Ananya Sharma')).toBeInTheDocument();
    expect(within(tableRegion).getByText('ananya@example.com')).toBeInTheDocument();
    expect(within(tableRegion).getByText('₹2,998.00')).toBeInTheDocument();
    expect(within(tableRegion).queryAllByRole('link')).toHaveLength(0);

    // Refresh updates metrics dynamically
    fireEvent.click(screen.getByRole('button', { name: /refresh metrics/i }));
    expect(await screen.findByText('₹43,999.00')).toBeInTheDocument();
    expect(screen.getByText(/out of 19 total orders/i)).toBeInTheDocument();
  });

  it('renders empty recent orders message cleanly when recentOrders is empty', async () => {
    vi.mocked(adminService.getDashboard).mockResolvedValue({
      ...DASHBOARD_DATA,
      totalOrders: 0,
      ordersAwaitingProcessing: 0,
      totalRevenue: 0,
      recentOrders: [],
    });

    renderAdminApp('admin');

    expect(await screen.findByText(/no orders placed yet/i)).toBeInTheDocument();
  });

  it('displays API error state without fake metrics and recovers on retry', async () => {
    vi.mocked(adminService.getDashboard)
      .mockRejectedValueOnce(makeAxiosError(500, 'Dashboard aggregation failed'))
      .mockResolvedValueOnce(DASHBOARD_DATA);

    renderAdminApp('admin');

    expect(await screen.findByText(/unable to load admin dashboard/i)).toBeInTheDocument();
    expect(screen.getByText(/dashboard aggregation failed/i)).toBeInTheDocument();
    expect(screen.queryByText('₹42,500.00')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    expect(await screen.findByText('₹42,500.00')).toBeInTheDocument();
  });

  it('allows ADMIN sign out cleanly and redirects to /login', async () => {
    vi.mocked(adminService.getDashboard).mockResolvedValue(DASHBOARD_DATA);

    renderAdminApp('admin');

    expect(await screen.findByRole('heading', { name: /^admin dashboard$/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /sign out/i }));

    await waitFor(() => {
      expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
      expect(screen.getByRole('heading', { name: /login page/i })).toBeInTheDocument();
    });
  });
});
