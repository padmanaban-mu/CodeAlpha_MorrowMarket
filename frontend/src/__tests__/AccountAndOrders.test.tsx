import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { Navbar } from '../components/layout/Navbar';
import { ProtectedRoute } from '../components/routes/ProtectedRoute';
import { AccountPage } from '../pages/AccountPage';
import { OrdersPage } from '../pages/OrdersPage';
import { OrderDetailsPage } from '../pages/OrderDetailsPage';
import { TOKEN_STORAGE_KEY } from '../services/apiClient';
import { authService } from '../services/authService';
import { addressService } from '../services/addressService';
import { cartService } from '../services/cartService';
import { orderService } from '../services/orderService';
import type { Address } from '../types/address';
import type { OrderResponse } from '../types/order';

vi.mock('../services/authService', () => ({
  authService: {
    me: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
  },
}));

vi.mock('../services/addressService', () => ({
  addressService: {
    listAddresses: vi.fn(),
    createAddress: vi.fn(),
    updateAddress: vi.fn(),
    deleteAddress: vi.fn(),
  },
}));

vi.mock('../services/orderService', () => ({
  orderService: {
    placeOrder: vi.fn(),
    getOrders: vi.fn(),
    getOrderById: vi.fn(),
    cancelOrder: vi.fn(),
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
  id: 21,
  fullName: 'Devika Rao',
  email: 'devika@example.com',
  role: 'CUSTOMER' as const,
};

const SAVED_ADDRESS: Address = {
  id: 5,
  recipientName: 'Devika Rao',
  phone: '+91-9811122233',
  streetLine1: '12 Lavelle Road',
  streetLine2: 'Suite 4B',
  city: 'Bengaluru',
  state: 'Karnataka',
  postalCode: '560001',
  country: 'India',
  isDefault: true,
};

const PENDING_CARD_ORDER: OrderResponse = {
  id: 301,
  orderNumber: 'ORD-20261214-CARD01',
  status: 'PENDING',
  paymentMethod: 'SIMULATED_CARD',
  paymentStatus: 'PAID',
  subtotalAmount: 1499,
  shippingAmount: 0,
  totalAmount: 1499,
  shippingAddress: {
    recipientName: 'Devika Rao (Archive Snapshot)',
    phone: '+91-9811122233',
    streetLine1: '12 Lavelle Road',
    streetLine2: 'Suite 4B',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560001',
    country: 'India',
  },
  notes: 'Call before arrival',
  items: [
    {
      id: 901,
      productId: 4,
      productName: 'Minimalist LED Desk Lamp (Original Edition)',
      productSku: 'LMP-004',
      unitPrice: 1499,
      quantity: 1,
      lineTotal: 1499,
    },
  ],
  createdAt: '2026-12-14T04:00:00Z',
  updatedAt: '2026-12-14T04:00:00Z',
};

const CONFIRMED_COD_ORDER: OrderResponse = {
  ...PENDING_CARD_ORDER,
  id: 302,
  orderNumber: 'ORD-20261214-CONF02',
  status: 'CONFIRMED',
  paymentMethod: 'CASH_ON_DELIVERY',
  paymentStatus: 'PENDING',
  subtotalAmount: 799,
  shippingAmount: 49,
  totalAmount: 848,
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

function renderStageFApp(initialPath = '/account', authenticated = true) {
  if (authenticated) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'customer-jwt-token');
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
    window.localStorage.clear();
  }

  return render(
    <AuthProvider>
      <CartProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <Navbar />
          <Routes>
            <Route path="/" element={<div>Home Page</div>} />
            <Route path="/login" element={<LoginRedirectInspector />} />
            <Route
              path="/account"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <AccountPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/orders"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <OrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/orders/:id"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <OrderDetailsPage />
                </ProtectedRoute>
              }
            />
            <Route path="/cart" element={<div>Cart Page</div>} />
            <Route path="/products" element={<div>Catalogue Page</div>} />
          </Routes>
        </MemoryRouter>
      </CartProvider>
    </AuthProvider>,
  );
}

describe('Stage F — Customer Account, Order History & Order Details', () => {
  beforeEach(() => {
    cleanup();
    vi.resetAllMocks();
    window.localStorage.clear();
  });

  describe('Protected routes', () => {
    it.each(['/account', '/orders', '/orders/301'])(
      'redirects unauthenticated visitors from %s to /login preserving return URL',
      async (path) => {
        renderStageFApp(path, false);

        expect(await screen.findByRole('heading', { name: /login page/i })).toBeInTheDocument();
        expect(screen.getByTestId('redirect-url')).toHaveTextContent(
          `/login?redirect=${encodeURIComponent(path)}`,
        );
      },
    );
  });

  describe('AccountPage', () => {
    it('renders customer profile, retries address errors, performs address CRUD, and logs out', async () => {
      vi.mocked(addressService.listAddresses)
        .mockRejectedValueOnce(makeAxiosError(500, 'Address service error'))
        .mockResolvedValueOnce([SAVED_ADDRESS]);

      const createdAddress: Address = {
        ...SAVED_ADDRESS,
        id: 14,
        recipientName: 'Devika Rao (Studio)',
        streetLine1: '88 MG Road',
        streetLine2: null,
        isDefault: false,
      };
      vi.mocked(addressService.createAddress).mockResolvedValue(createdAddress);
      vi.mocked(addressService.updateAddress).mockResolvedValue({
        ...createdAddress,
        streetLine1: '90 MG Road Updated',
      });
      vi.mocked(addressService.deleteAddress).mockResolvedValue(undefined);

      renderStageFApp('/account', true);

      expect(await screen.findByRole('heading', { name: /devika rao/i })).toBeInTheDocument();
      expect(screen.getByText('devika@example.com')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /order history/i })).toHaveAttribute('href', '/orders');

      // Retry after address API error
      expect(await screen.findByText(/address service error/i)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /^retry$/i }));
      expect(await screen.findByText('12 Lavelle Road, Suite 4B')).toBeInTheDocument();

      // Create new address with validation guard first
      fireEvent.click(screen.getByRole('button', { name: /add new address/i }));
      fireEvent.click(screen.getByRole('button', { name: /^save address$/i }));
      expect(await screen.findByText(/recipient name is required/i)).toBeInTheDocument();
      expect(addressService.createAddress).not.toHaveBeenCalled();

      fireEvent.change(screen.getByLabelText(/recipient name/i), {
        target: { value: 'Devika Rao (Studio)' },
      });
      fireEvent.change(screen.getByLabelText(/phone number/i), {
        target: { value: '+91-9811122233' },
      });
      fireEvent.change(screen.getByLabelText(/street address line 1/i), {
        target: { value: '88 MG Road' },
      });
      fireEvent.change(screen.getByLabelText(/^city/i), { target: { value: 'Bengaluru' } });
      fireEvent.change(screen.getByLabelText(/^state/i), { target: { value: 'Karnataka' } });
      fireEvent.change(screen.getByLabelText(/postal \/ pin code/i), {
        target: { value: '560001' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^save address$/i }));

      // Note: screen.getByText(/88 MG Road/i) & /90 MG Road Updated/i handle comma/line2 formatting cleanly too
      expect(await screen.findByText(/88 MG Road/i)).toBeInTheDocument();

      // Edit created address
      fireEvent.click(
        screen.getByRole('button', { name: /edit address for devika rao \(studio\)/i }),
      );
      fireEvent.change(screen.getByLabelText(/street address line 1/i), {
        target: { value: '90 MG Road Updated' },
      });
      fireEvent.click(screen.getByRole('button', { name: /update address/i }));

      expect(await screen.findByText('90 MG Road Updated')).toBeInTheDocument();

      // Delete created address with confirmation modal
      fireEvent.click(
        screen.getByRole('button', { name: /delete address for devika rao \(studio\)/i }),
      );
      expect(
        await screen.findByRole('heading', { name: /remove this saved address/i }),
      ).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /yes, remove address/i }));

      await waitFor(() => {
        expect(addressService.deleteAddress).toHaveBeenCalledWith(14);
        expect(screen.queryByText('90 MG Road Updated')).not.toBeInTheDocument();
      });

      // Sign out from AccountPage
      const signOutButtons = screen.getAllByRole('button', { name: /sign out/i });
      fireEvent.click(signOutButtons[signOutButtons.length - 1]);

      await waitFor(() => {
        expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
        expect(screen.getByText('Home Page')).toBeInTheDocument();
      });
    });
  });

  describe('OrdersPage', () => {
    it('renders empty state when customer has no orders', async () => {
      vi.mocked(orderService.getOrders).mockResolvedValue({
        content: [],
        page: 0,
        size: 10,
        totalElements: 0,
        totalPages: 0,
        first: true,
        last: true,
      });

      renderStageFApp('/orders', true);

      expect(
        await screen.findByText(/you have not placed any orders yet/i),
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /browse the collection/i })).toHaveAttribute(
        'href',
        '/products',
      );
    });

    it('retries on error and paginates real order history with links to details', async () => {
      vi.mocked(orderService.getOrders)
        .mockRejectedValueOnce(makeAxiosError(503, 'Orders temporarily unavailable'))
        .mockResolvedValueOnce({
          content: [PENDING_CARD_ORDER],
          page: 0,
          size: 10,
          totalElements: 12,
          totalPages: 2,
          first: true,
          last: false,
        })
        .mockResolvedValueOnce({
          content: [CONFIRMED_COD_ORDER],
          page: 1,
          size: 10,
          totalElements: 12,
          totalPages: 2,
          first: false,
          last: true,
        });

      renderStageFApp('/orders', true);

      expect(await screen.findByText(/orders temporarily unavailable/i)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /try again/i }));

      expect(await screen.findByText('ORD-20261214-CARD01')).toBeInTheDocument();
      expect(screen.getByText('₹1,499.00')).toBeInTheDocument();
      expect(screen.getByText('PENDING')).toBeInTheDocument();
      expect(screen.getByText(/payment: paid/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /view details/i })).toHaveAttribute(
        'href',
        '/orders/301',
      );

      fireEvent.click(screen.getByRole('button', { name: /next/i }));

      expect(await screen.findByText('ORD-20261214-CONF02')).toBeInTheDocument();
      expect(orderService.getOrders).toHaveBeenLastCalledWith(1, 10);
    });
  });

  describe('OrderDetailsPage & Cancellation', () => {
    it('renders historical snapshot details and allows cancelling PENDING order with confirmation', async () => {
      vi.mocked(orderService.getOrderById).mockResolvedValue(PENDING_CARD_ORDER);
      vi.mocked(orderService.cancelOrder).mockResolvedValue({
        ...PENDING_CARD_ORDER,
        status: 'CANCELLED',
        paymentStatus: 'REFUNDED',
      });

      renderStageFApp('/orders/301', true);

      expect(
        await screen.findByRole('heading', { name: /order #ord-20261214-card01/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Minimalist LED Desk Lamp (Original Edition)'),
      ).toBeInTheDocument();
      expect(screen.getByText('Devika Rao (Archive Snapshot)')).toBeInTheDocument();
      expect(screen.getByText('Free')).toBeInTheDocument();

      // Open confirmation dialog and cancel safely first
      fireEvent.click(screen.getByRole('button', { name: /cancel order/i }));
      expect(
        await screen.findByRole('heading', { name: /cancel order #ord-20261214-card01/i }),
      ).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /keep order/i }));
      expect(orderService.cancelOrder).not.toHaveBeenCalled();

      // Confirm cancellation -> updates from returned backend OrderResponse
      fireEvent.click(screen.getByRole('button', { name: /cancel order/i }));
      fireEvent.click(await screen.findByRole('button', { name: /yes, cancel order/i }));

      await waitFor(() => {
        expect(orderService.cancelOrder).toHaveBeenCalledWith(301);
        expect(screen.getByText(/order status: cancelled/i)).toBeInTheDocument();
        expect(screen.getByText(/payment status: refunded/i)).toBeInTheDocument();
      });
      expect(screen.queryByRole('button', { name: /cancel order/i })).not.toBeInTheDocument();
    });

    it('hides cancellation control for non-PENDING orders', async () => {
      vi.mocked(orderService.getOrderById).mockResolvedValue(CONFIRMED_COD_ORDER);

      renderStageFApp('/orders/302', true);

      expect(
        await screen.findByRole('heading', { name: /order #ord-20261214-conf02/i }),
      ).toBeInTheDocument();
      expect(screen.getByText(/order status: confirmed/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /cancel order/i })).not.toBeInTheDocument();
    });

    it('shows error and preserves non-optimistic order state if cancellation fails (409)', async () => {
      vi.mocked(orderService.getOrderById).mockResolvedValue(PENDING_CARD_ORDER);
      vi.mocked(orderService.cancelOrder).mockRejectedValue(
        makeAxiosError(409, 'Only PENDING orders can be cancelled'),
      );

      renderStageFApp('/orders/301', true);

      fireEvent.click(await screen.findByRole('button', { name: /cancel order/i }));
      fireEvent.click(await screen.findByRole('button', { name: /yes, cancel order/i }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        /only pending orders can be cancelled/i,
      );
      expect(screen.getByText(/order status: pending/i)).toBeInTheDocument();
    });
  });
});
