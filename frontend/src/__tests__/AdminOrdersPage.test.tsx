import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { AdminLayout } from '../components/layout/AdminLayout';
import { ProtectedRoute } from '../components/routes/ProtectedRoute';
import { AdminOrdersPage } from '../pages/AdminOrdersPage';
import { AdminOrderDetailsPage } from '../pages/AdminOrderDetailsPage';
import { TOKEN_STORAGE_KEY } from '../services/apiClient';
import { authService } from '../services/authService';
import { adminService } from '../services/adminService';
import { cartService } from '../services/cartService';
import type { AdminOrderDetailResponse, AdminOrderSummary } from '../types/admin';
import type { PagedResponse } from '../types/api';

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
    getOrders: vi.fn(),
    getOrderById: vi.fn(),
    updateOrderStatus: vi.fn(),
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
  fullName: 'Vikram Sethi',
  email: 'vikram@example.com',
  role: 'CUSTOMER' as const,
};

const PENDING_ORDER_SUMMARY: AdminOrderSummary = {
  id: 3,
  orderNumber: 'ORD-20261214-UL9ELG',
  customerId: 2,
  customerName: 'Vikram Sethi',
  customerEmail: 'vikram@example.com',
  status: 'PENDING',
  paymentMethod: 'SIMULATED_CARD',
  paymentStatus: 'PAID',
  totalAmount: 1498,
  createdAt: '2026-12-14T02:15:00Z',
  updatedAt: '2026-12-14T02:15:00Z',
};

const CONFIRMED_COD_SUMMARY: AdminOrderSummary = {
  id: 2,
  orderNumber: 'ORD-20261214-SFMLRC',
  customerId: 5,
  customerName: 'Ananya Rao',
  customerEmail: 'ananya@example.com',
  status: 'CONFIRMED',
  paymentMethod: 'CASH_ON_DELIVERY',
  paymentStatus: 'PENDING',
  totalAmount: 648,
  createdAt: '2026-12-14T01:10:00Z',
  updatedAt: '2026-12-14T01:25:00Z',
};

const PENDING_ORDER_DETAIL: AdminOrderDetailResponse = {
  id: 3,
  orderNumber: 'ORD-20261214-UL9ELG',
  status: 'PENDING',
  paymentMethod: 'SIMULATED_CARD',
  paymentStatus: 'PAID',
  subtotalAmount: 1498,
  shippingAmount: 0,
  totalAmount: 1498,
  customer: {
    id: 2,
    fullName: 'Vikram Sethi',
    email: 'vikram@example.com',
  },
  shippingAddress: {
    recipientName: 'Vikram Sethi',
    phone: '+91-9876543210',
    streetLine1: '42 Indiranagar 100ft Rd',
    streetLine2: 'Suite 3B',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560038',
    country: 'India',
  },
  notes: 'Leave package with building security.',
  items: [
    {
      id: 31,
      productId: 10,
      productName: 'Handthrown Matcha Whisk Bowl (Edition 2026)',
      productSku: 'CER-LEGACY-01',
      unitPrice: 749,
      quantity: 2,
      lineTotal: 1498,
    },
  ],
  allowedNextStatuses: ['CONFIRMED', 'CANCELLED'],
  createdAt: '2026-12-14T02:15:00Z',
  updatedAt: '2026-12-14T02:15:00Z',
};

function makePagedOrders(
  content: AdminOrderSummary[],
  overrides: Partial<PagedResponse<AdminOrderSummary>> = {},
): PagedResponse<AdminOrderSummary> {
  return {
    content,
    page: 0,
    size: 12,
    totalElements: content.length,
    totalPages: 1,
    first: true,
    last: true,
    ...overrides,
  };
}

function makeAxiosError(status: number, message: string): AxiosError {
  return new AxiosError(
    message,
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    {
      status,
      statusText: String(status),
      headers: new AxiosHeaders(),
      config: { headers: new AxiosHeaders() },
      data: { message, status },
    },
  );
}

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="location-display">{`${location.pathname}${location.search}`}</div>;
}

function renderAdminOrdersRouter(initialPath = '/admin/orders') {
  return render(
    <AuthProvider>
      <CartProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route path="/" element={<div>Storefront Home</div>} />
            <Route path="/login" element={<div>Login Page Marker</div>} />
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
              <Route index element={<div>Dashboard Placeholder</div>} />
              <Route path="orders" element={<AdminOrdersPage />} />
              <Route path="orders/:id" element={<AdminOrderDetailsPage />} />
            </Route>
          </Routes>
          <LocationDisplay />
        </MemoryRouter>
      </CartProvider>
    </AuthProvider>,
  );
}

describe('AdminOrdersPage & AdminOrderDetailsPage (Stage K)', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
    vi.clearAllMocks();
    vi.mocked(cartService.getCart).mockResolvedValue({
      items: [],
      totalItems: 0,
      subtotalAmount: 0,
      estimatedShippingAmount: 0,
      estimatedTotalAmount: 0,
      hasUnavailableItems: false,
    });
  });

  it('redirects unauthenticated users away from /admin/orders and /admin/orders/:id', async () => {
    renderAdminOrdersRouter('/admin/orders');

    await waitFor(() => {
      expect(screen.getByText('Login Page Marker')).toBeInTheDocument();
      expect(screen.getByTestId('location-display')).toHaveTextContent('/login?redirect=%2Fadmin%2Forders');
    });
    expect(adminService.getOrders).not.toHaveBeenCalled();

    cleanup();
    renderAdminOrdersRouter('/admin/orders/3');
    await waitFor(() => {
      expect(screen.getByTestId('location-display')).toHaveTextContent('/login?redirect=%2Fadmin%2Forders%2F3');
    });
    expect(adminService.getOrderById).not.toHaveBeenCalled();
  });

  it('blocks CUSTOMER users from accessing /admin/orders and /admin/orders/:id', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'customer-jwt');
    vi.mocked(authService.me).mockResolvedValue(CUSTOMER_USER);

    renderAdminOrdersRouter('/admin/orders');

    await waitFor(() => {
      expect(screen.getByText('Access restricted')).toBeInTheDocument();
    });
    expect(adminService.getOrders).not.toHaveBeenCalled();

    cleanup();
    renderAdminOrdersRouter('/admin/orders/3');
    await waitFor(() => {
      expect(screen.getByText('Access restricted')).toBeInTheDocument();
    });
    expect(adminService.getOrderById).not.toHaveBeenCalled();
  });

  it('renders admin order list with real backend columns and AdminLayout nav link', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'admin-jwt');
    vi.mocked(authService.me).mockResolvedValue(ADMIN_USER);
    vi.mocked(adminService.getOrders).mockResolvedValue(
      makePagedOrders([PENDING_ORDER_SUMMARY, CONFIRMED_COD_SUMMARY]),
    );

    renderAdminOrdersRouter('/admin/orders');

    const table = await screen.findByRole('table');
    expect(screen.getByRole('heading', { name: 'Customer Orders' })).toBeInTheDocument();

    const ordersNavLink = screen.getByRole('link', { name: 'Orders' });
    expect(ordersNavLink).toHaveAttribute('href', '/admin/orders');
    expect(ordersNavLink).toHaveAttribute('aria-current', 'page');

    expect(within(table).getByText('ORD-20261214-UL9ELG')).toBeInTheDocument();
    expect(within(table).getByText('Vikram Sethi')).toBeInTheDocument();
    expect(within(table).getByText('vikram@example.com')).toBeInTheDocument();
    expect(within(table).getByText('Simulated Card Payment')).toBeInTheDocument();
    expect(within(table).getByText('PAID')).toBeInTheDocument();
    expect(within(table).getByText('₹1,498.00')).toBeInTheDocument();

    expect(within(table).getByText('ORD-20261214-SFMLRC')).toBeInTheDocument();
    expect(within(table).getByText('Ananya Rao')).toBeInTheDocument();
    expect(within(table).getByText('Cash on Delivery (COD)')).toBeInTheDocument();
    expect(within(table).getByText('₹648.00')).toBeInTheDocument();
  });

  it('supports backend search, status filter, reset filters, and pagination', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'admin-jwt');
    vi.mocked(authService.me).mockResolvedValue(ADMIN_USER);
    vi.mocked(adminService.getOrders).mockResolvedValue(
      makePagedOrders([PENDING_ORDER_SUMMARY], {
        page: 0,
        size: 12,
        totalElements: 15,
        totalPages: 2,
        first: true,
        last: false,
      }),
    );

    renderAdminOrdersRouter('/admin/orders');

    await waitFor(() => {
      expect(screen.getByText('ORD-20261214-UL9ELG')).toBeInTheDocument();
    });

    // Pagination Next
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => {
      expect(adminService.getOrders).toHaveBeenCalledWith({ page: 1, size: 12 });
    });

    // Search resets page to 0
    fireEvent.change(screen.getByLabelText('Search orders'), {
      target: { value: 'UL9ELG' },
    });
    fireEvent.submit(screen.getByLabelText('Search orders').closest('form')!);
    await waitFor(() => {
      expect(adminService.getOrders).toHaveBeenCalledWith({
        q: 'UL9ELG',
        page: 0,
        size: 12,
      });
    });

    // Status filter
    fireEvent.change(screen.getByLabelText('Order status'), {
      target: { value: 'PENDING' },
    });
    await waitFor(() => {
      expect(adminService.getOrders).toHaveBeenCalledWith({
        q: 'UL9ELG',
        status: 'PENDING',
        page: 0,
        size: 12,
      });
    });

    // Reset filters
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    await waitFor(() => {
      expect(adminService.getOrders).toHaveBeenLastCalledWith({
        page: 0,
        size: 12,
      });
    });
  });

  it('shows empty filtered state and recovers from API list errors via Retry', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'admin-jwt');
    vi.mocked(authService.me).mockResolvedValue(ADMIN_USER);
    vi.mocked(adminService.getOrders)
      .mockRejectedValueOnce(makeAxiosError(500, 'Database connection timed out'))
      .mockResolvedValueOnce(makePagedOrders([]));

    renderAdminOrdersRouter('/admin/orders');

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Database connection timed out');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(screen.getByText('No customer orders yet')).toBeInTheDocument();
    });
  });

  it('renders historical order snapshots on /admin/orders/:id without fetching live products', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'admin-jwt');
    vi.mocked(authService.me).mockResolvedValue(ADMIN_USER);
    vi.mocked(adminService.getOrderById).mockResolvedValue(PENDING_ORDER_DETAIL);

    renderAdminOrdersRouter('/admin/orders/3');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'ORD-20261214-UL9ELG' })).toBeInTheDocument();
    });

    expect(screen.getByText('Handthrown Matcha Whisk Bowl (Edition 2026)')).toBeInTheDocument();
    expect(screen.getByText('SKU: CER-LEGACY-01')).toBeInTheDocument();
    expect(screen.getByText('₹749.00')).toBeInTheDocument();
    expect(screen.getAllByText('₹1,498.00').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('42 Indiranagar 100ft Rd')).toBeInTheDocument();
    expect(screen.getByText('Leave package with building security.')).toBeInTheDocument();
    expect(screen.getByText('Customer ID #2')).toBeInTheDocument();
    expect(adminService.getProductById).not.toHaveBeenCalled();

    // Only backend-permitted next transitions for PENDING are rendered
    expect(screen.getByRole('button', { name: 'Confirm order' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel order' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark as delivered' })).not.toBeInTheDocument();
  });

  it('requires confirmation before updating order status and updates state non-optimistically from backend', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'admin-jwt');
    vi.mocked(authService.me).mockResolvedValue(ADMIN_USER);
    vi.mocked(adminService.getOrderById).mockResolvedValue(PENDING_ORDER_DETAIL);

    const updatedOrder: AdminOrderDetailResponse = {
      ...PENDING_ORDER_DETAIL,
      status: 'CONFIRMED',
      allowedNextStatuses: ['PROCESSING', 'CANCELLED'],
      updatedAt: '2026-12-14T02:20:00Z',
    };
    vi.mocked(adminService.updateOrderStatus).mockResolvedValue(updatedOrder);

    renderAdminOrdersRouter('/admin/orders/3');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Confirm order' })).toBeInTheDocument();
    });

    // Abort confirmation first
    fireEvent.click(screen.getByRole('button', { name: 'Confirm order' }));
    expect(screen.getByText('Confirm Order Status Update')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep current status' }));
    expect(adminService.updateOrderStatus).not.toHaveBeenCalled();

    // Re-open and confirm
    fireEvent.click(screen.getByRole('button', { name: 'Confirm order' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm transition' }));

    await waitFor(() => {
      expect(adminService.updateOrderStatus).toHaveBeenCalledWith(3, { status: 'CONFIRMED' });
    });

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Order status updated to CONFIRMED.');
    });

    expect(screen.getByRole('button', { name: 'Start processing' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel order' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm order' })).not.toBeInTheDocument();
  });

  it('displays server cancellation refund & stock effects and hides transitions in terminal states', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'admin-jwt');
    vi.mocked(authService.me).mockResolvedValue(ADMIN_USER);
    vi.mocked(adminService.getOrderById).mockResolvedValue(PENDING_ORDER_DETAIL);

    const cancelledOrder: AdminOrderDetailResponse = {
      ...PENDING_ORDER_DETAIL,
      status: 'CANCELLED',
      paymentStatus: 'REFUNDED',
      allowedNextStatuses: [],
      updatedAt: '2026-12-14T02:22:00Z',
    };
    vi.mocked(adminService.updateOrderStatus).mockResolvedValue(cancelledOrder);

    renderAdminOrdersRouter('/admin/orders/3');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Cancel order' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Cancel order' }));
    expect(
      screen.getByText(/restore reserved product inventory on the server/i),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm transition' }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Order status updated to CANCELLED.');
      expect(screen.getByRole('status')).toHaveTextContent('Payment status is now REFUNDED.');
    });

    expect(
      screen.getByText(/This order is in terminal state/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument();
  });

  it('prevents duplicate status transition submissions and handles 409 conflict rejection cleanly', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'admin-jwt');
    vi.mocked(authService.me).mockResolvedValue(ADMIN_USER);

    const refreshedOrder: AdminOrderDetailResponse = {
      ...PENDING_ORDER_DETAIL,
      status: 'DELIVERED',
      paymentStatus: 'PAID',
      allowedNextStatuses: [],
    };
    vi.mocked(adminService.getOrderById)
      .mockResolvedValueOnce(PENDING_ORDER_DETAIL)
      .mockResolvedValueOnce(refreshedOrder);

    let rejectPending!: (reason?: unknown) => void;
    vi.mocked(adminService.updateOrderStatus).mockImplementation(
      () =>
        new Promise((_, reject) => {
          rejectPending = reject;
        }),
    );

    renderAdminOrdersRouter('/admin/orders/3');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Confirm order' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Confirm order' }));
    const confirmBtn = screen.getByRole('button', { name: 'Confirm transition' });

    fireEvent.click(confirmBtn);
    fireEvent.click(confirmBtn);

    expect(adminService.updateOrderStatus).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Updating…' })).toBeDisabled();

    // Backend rejects due to concurrent stale state (409 Conflict)
    rejectPending(makeAxiosError(409, 'Invalid order status transition from DELIVERED to CONFIRMED'));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Invalid order status transition from DELIVERED to CONFIRMED',
      );
    });

    // Order remains non-optimistically untouched until admin explicitly refreshes
    expect(screen.getByText('Current: PENDING')).toBeInTheDocument();

    const alertBox = screen.getByRole('alert');
    fireEvent.click(within(alertBox).getByRole('button', { name: 'Refresh order' }));

    await waitFor(() => {
      expect(screen.getByText('Current: DELIVERED')).toBeInTheDocument();
    });
  });
});
