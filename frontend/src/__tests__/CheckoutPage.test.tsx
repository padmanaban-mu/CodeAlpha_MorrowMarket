import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { Navbar } from '../components/layout/Navbar';
import { ProtectedRoute } from '../components/routes/ProtectedRoute';
import { CheckoutPage } from '../pages/CheckoutPage';
import { TOKEN_STORAGE_KEY } from '../services/apiClient';
import { authService } from '../services/authService';
import { cartService } from '../services/cartService';
import { addressService } from '../services/addressService';
import { orderService } from '../services/orderService';
import type { Address } from '../types/address';
import type { CartResponse } from '../types/cart';
import type { OrderResponse } from '../types/order';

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
  },
}));

const CUSTOMER_USER = {
  id: 8,
  fullName: 'Rohan Kulkarni',
  email: 'rohan@example.com',
  role: 'CUSTOMER' as const,
};

const ADDRESS_DEFAULT: Address = {
  id: 3,
  recipientName: 'Rohan Kulkarni',
  phone: '+91-9876543210',
  streetLine1: '42 MG Road',
  streetLine2: 'Indiranagar',
  city: 'Bengaluru',
  state: 'Karnataka',
  postalCode: '560038',
  country: 'India',
  isDefault: true,
};

const ADDRESS_WORK: Address = {
  id: 9,
  recipientName: 'Rohan Kulkarni (Studio)',
  phone: '+91-9988776655',
  streetLine1: '18 Church Street',
  streetLine2: null,
  city: 'Bengaluru',
  state: 'Karnataka',
  postalCode: '560001',
  country: 'India',
  isDefault: false,
};

const POPULATED_CART: CartResponse = {
  items: [
    {
      id: 11,
      productId: 5,
      productName: 'Insulated Stainless Steel Bottle (750ml)',
      productSlug: 'insulated-bottle-750ml',
      categoryName: 'Home & Living',
      productImageUrl: null,
      unitPrice: 799,
      quantity: 1,
      lineTotal: 799,
      stockQuantity: 20,
      available: true,
      availabilityMessage: null,
    },
  ],
  totalItems: 1,
  subtotalAmount: 799,
  estimatedShippingAmount: 49,
  estimatedTotalAmount: 848,
  hasUnavailableItems: false,
};

const CREATED_ORDER: OrderResponse = {
  id: 204,
  orderNumber: 'ORD-20261214-MM01',
  status: 'PENDING',
  paymentMethod: 'CASH_ON_DELIVERY',
  paymentStatus: 'PENDING',
  subtotalAmount: 799,
  shippingAmount: 49,
  totalAmount: 848,
  shippingAddress: {
    recipientName: ADDRESS_WORK.recipientName,
    phone: ADDRESS_WORK.phone,
    streetLine1: ADDRESS_WORK.streetLine1,
    streetLine2: ADDRESS_WORK.streetLine2,
    city: ADDRESS_WORK.city,
    state: ADDRESS_WORK.state,
    postalCode: ADDRESS_WORK.postalCode,
    country: ADDRESS_WORK.country,
  },
  notes: 'Leave at reception',
  items: [
    {
      id: 301,
      productId: 5,
      productName: 'Insulated Stainless Steel Bottle (750ml)',
      productSku: 'HOM-5005',
      unitPrice: 799,
      quantity: 1,
      lineTotal: 799,
    },
  ],
  createdAt: '2026-12-14T09:10:00Z',
  updatedAt: '2026-12-14T09:10:00Z',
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

function renderCheckoutApp(authenticated = true) {
  if (authenticated) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'customer-jwt');
    vi.mocked(authService.me).mockResolvedValue(CUSTOMER_USER);
  } else {
    window.localStorage.clear();
  }

  return render(
    <AuthProvider>
      <CartProvider>
        <MemoryRouter initialEntries={['/checkout']}>
          <Navbar />
          <Routes>
            <Route
              path="/checkout"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <CheckoutPage />
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<LoginRedirectInspector />} />
            <Route path="/cart" element={<div>Shopping Bag Page</div>} />
            <Route path="/products" element={<div>Catalogue Page</div>} />
            <Route path="/" element={<div>Home Page</div>} />
          </Routes>
        </MemoryRouter>
      </CartProvider>
    </AuthProvider>,
  );
}

describe('Stage E — CheckoutPage', () => {
  beforeEach(() => {
    cleanup();
    vi.resetAllMocks();
    window.localStorage.clear();
  });

  it('redirects unauthenticated visitors away from /checkout to /login?redirect=%2Fcheckout', async () => {
    renderCheckoutApp(false);

    expect(await screen.findByRole('heading', { name: /login page/i })).toBeInTheDocument();
    expect(screen.getByTestId('redirect-url')).toHaveTextContent('/login?redirect=%2Fcheckout');
    expect(orderService.placeOrder).not.toHaveBeenCalled();
  });

  it('shows loading state and retries address fetch failure cleanly', async () => {
    let resolveCart!: (value: CartResponse) => void;
    vi.mocked(cartService.getCart).mockReturnValue(
      new Promise<CartResponse>((resolve) => {
        resolveCart = resolve;
      }),
    );
    vi.mocked(addressService.listAddresses)
      .mockRejectedValueOnce(makeAxiosError(500, 'Address service unavailable'))
      .mockResolvedValueOnce([ADDRESS_DEFAULT]);

    renderCheckoutApp(true);

    expect(await screen.findAllByText(/preparing your morrow market checkout/i)).not.toHaveLength(0);

    resolveCart(POPULATED_CART);

    expect(await screen.findByText(/address service unavailable/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^retry$/i }));

    expect(await screen.findByText('42 MG Road, Indiranagar')).toBeInTheDocument();
  });

  it('prevents checkout and renders empty state when cart is empty', async () => {
    vi.mocked(cartService.getCart).mockResolvedValue({
      items: [],
      totalItems: 0,
      subtotalAmount: 0,
      estimatedShippingAmount: 0,
      estimatedTotalAmount: 0,
      hasUnavailableItems: false,
    });
    vi.mocked(addressService.listAddresses).mockResolvedValue([ADDRESS_DEFAULT]);

    renderCheckoutApp(true);

    expect(await screen.findByText(/your shopping bag is empty/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse the collection/i })).toHaveAttribute(
      'href',
      '/products',
    );
    expect(screen.queryByRole('button', { name: /complete simulated payment/i })).not.toBeInTheDocument();
  });

  it('allows adding a new address with validation and selecting it', async () => {
    vi.mocked(cartService.getCart).mockResolvedValue(POPULATED_CART);
    vi.mocked(addressService.listAddresses).mockResolvedValue([]);
    vi.mocked(addressService.createAddress).mockResolvedValue(ADDRESS_DEFAULT);

    renderCheckoutApp(true);

    // Form opens automatically when no saved addresses exist
    expect(await screen.findByRole('heading', { name: /add a delivery address/i })).toBeInTheDocument();

    // Submitting blank form displays client validation errors without hitting API
    fireEvent.click(screen.getByRole('button', { name: /save & use this address/i }));
    expect(await screen.findByText(/recipient name is required/i)).toBeInTheDocument();
    expect(addressService.createAddress).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/recipient name/i), {
      target: { value: ADDRESS_DEFAULT.recipientName },
    });
    fireEvent.change(screen.getByLabelText(/phone number/i), {
      target: { value: ADDRESS_DEFAULT.phone },
    });
    fireEvent.change(screen.getByLabelText(/street address line 1/i), {
      target: { value: ADDRESS_DEFAULT.streetLine1 },
    });
    fireEvent.change(screen.getByLabelText(/apartment, suite/i), {
      target: { value: ADDRESS_DEFAULT.streetLine2 ?? '' },
    });
    fireEvent.change(screen.getByLabelText(/^city/i), {
      target: { value: ADDRESS_DEFAULT.city },
    });
    fireEvent.change(screen.getByLabelText(/^state/i), {
      target: { value: ADDRESS_DEFAULT.state },
    });
    fireEvent.change(screen.getByLabelText(/postal \/ pin code/i), {
      target: { value: ADDRESS_DEFAULT.postalCode },
    });
    fireEvent.change(screen.getByLabelText(/^country/i), {
      target: { value: ADDRESS_DEFAULT.country },
    });

    fireEvent.click(screen.getByRole('button', { name: /save & use this address/i }));

    await waitFor(() => {
      expect(addressService.createAddress).toHaveBeenCalledWith({
        recipientName: ADDRESS_DEFAULT.recipientName,
        phone: ADDRESS_DEFAULT.phone,
        streetLine1: ADDRESS_DEFAULT.streetLine1,
        streetLine2: ADDRESS_DEFAULT.streetLine2,
        city: ADDRESS_DEFAULT.city,
        state: ADDRESS_DEFAULT.state,
        postalCode: ADDRESS_DEFAULT.postalCode,
        country: ADDRESS_DEFAULT.country,
        isDefault: true,
      });
      expect(screen.getByText('42 MG Road, Indiranagar')).toBeInTheDocument();
    });
  });

  it('selects saved address, selects payment method, submits exact DTO, shows confirmation, and refreshes CartContext', async () => {
    vi.mocked(cartService.getCart)
      .mockResolvedValueOnce(POPULATED_CART)
      .mockResolvedValueOnce({
        items: [],
        totalItems: 0,
        subtotalAmount: 0,
        estimatedShippingAmount: 0,
        estimatedTotalAmount: 0,
        hasUnavailableItems: false,
      });
    vi.mocked(addressService.listAddresses).mockResolvedValue([ADDRESS_DEFAULT, ADDRESS_WORK]);
    vi.mocked(orderService.placeOrder).mockResolvedValue(CREATED_ORDER);

    renderCheckoutApp(true);

    // Default address is initially selected; switch to Studio address
    const studioRadio = await screen.findByRole('radio', { name: /rohan kulkarni \(studio\)/i });
    fireEvent.click(studioRadio);

    // Switch payment method to Cash on Delivery and enter delivery note
    fireEvent.click(screen.getByRole('radio', { name: /cash on delivery/i }));
    fireEvent.change(screen.getByLabelText(/delivery instructions/i), {
      target: { value: 'Leave at reception' },
    });

    const nav = screen.getByRole('navigation', { name: /primary/i });
    expect(within(nav).getByText('1')).toBeInTheDocument();

    // Verify backend-authoritative summary totals (₹799 + ₹49 shipping = ₹848)
    const summaryAside = screen.getByRole('complementary');
    expect(within(summaryAside).getAllByText('₹799.00').length).toBeGreaterThanOrEqual(2);
    expect(within(summaryAside).getByText('₹49.00')).toBeInTheDocument();
    expect(within(summaryAside).getByText('₹848.00')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /place cod order · ₹848\.00/i }));

    await waitFor(() => {
      expect(orderService.placeOrder).toHaveBeenCalledTimes(1);
      expect(orderService.placeOrder).toHaveBeenCalledWith({
        addressId: 9,
        shippingAddress: null,
        saveAddress: false,
        paymentMethod: 'CASH_ON_DELIVERY',
        notes: 'Leave at reception',
      });
    });

    // Confirmation page uses actual returned OrderResponse and cart badge refreshes to empty
    expect(await screen.findByRole('heading', { name: /order #ord-20261214-mm01/i })).toBeInTheDocument();
    expect(screen.getByText(/payment status: pending/i)).toBeInTheDocument();
    expect(screen.getByText('18 Church Street')).toBeInTheDocument();
    expect(within(nav).queryByText('1')).not.toBeInTheDocument();
  });

  it('prevents duplicate order submissions while request is in flight', async () => {
    let resolveOrder!: (value: OrderResponse) => void;
    vi.mocked(cartService.getCart)
      .mockResolvedValueOnce(POPULATED_CART)
      .mockResolvedValueOnce({
        items: [],
        totalItems: 0,
        subtotalAmount: 0,
        estimatedShippingAmount: 0,
        estimatedTotalAmount: 0,
        hasUnavailableItems: false,
      });
    vi.mocked(addressService.listAddresses).mockResolvedValue([ADDRESS_DEFAULT]);
    vi.mocked(orderService.placeOrder).mockReturnValue(
      new Promise<OrderResponse>((resolve) => {
        resolveOrder = resolve;
      }),
    );

    renderCheckoutApp(true);

    const submitBtn = await screen.findByRole('button', {
      name: /complete simulated payment · ₹848\.00/i,
    });

    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    expect(orderService.placeOrder).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /placing your order/i })).toBeDisabled();

    resolveOrder({ ...CREATED_ORDER, paymentMethod: 'SIMULATED_CARD', paymentStatus: 'PAID' });

    expect(await screen.findByRole('heading', { name: /order #ord-20261214-mm01/i })).toBeInTheDocument();
  });

  it('handles 409 stock conflict and API failure without clearing the cart or showing confirmation', async () => {
    vi.mocked(cartService.getCart).mockResolvedValue(POPULATED_CART);
    vi.mocked(addressService.listAddresses).mockResolvedValue([ADDRESS_DEFAULT]);
    vi.mocked(orderService.placeOrder).mockRejectedValueOnce(
      makeAxiosError(409, "Insufficient stock for 'Insulated Stainless Steel Bottle (750ml)'"),
    );

    renderCheckoutApp(true);

    const submitBtn = await screen.findByRole('button', {
      name: /complete simulated payment · ₹848\.00/i,
    });
    fireEvent.click(submitBtn);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /insufficient stock for 'insulated stainless steel bottle \(750ml\)'/i,
    );
    expect(screen.getByRole('link', { name: /adjust shopping bag/i })).toHaveAttribute('href', '/cart');
    expect(screen.queryByRole('heading', { name: /order #/i })).not.toBeInTheDocument();

    // CartContext and Navbar count remain preserved
    const nav = screen.getByRole('navigation', { name: /primary/i });
    expect(within(nav).getByText('1')).toBeInTheDocument();
  });

  it('supports editing an existing saved address via PUT /api/v1/addresses/{id}', async () => {
    const updatedAddress: Address = {
      ...ADDRESS_DEFAULT,
      streetLine1: '99 Indiranagar 100ft Road',
    };
    vi.mocked(cartService.getCart).mockResolvedValue(POPULATED_CART);
    vi.mocked(addressService.listAddresses).mockResolvedValue([ADDRESS_DEFAULT]);
    vi.mocked(addressService.updateAddress).mockResolvedValue(updatedAddress);

    renderCheckoutApp(true);

    const editBtn = await screen.findByRole('button', { name: /edit address for rohan kulkarni/i });
    fireEvent.click(editBtn);

    fireEvent.change(screen.getByLabelText(/street address line 1/i), {
      target: { value: '99 Indiranagar 100ft Road' },
    });
    fireEvent.click(screen.getByRole('button', { name: /update address/i }));

    await waitFor(() => {
      expect(addressService.updateAddress).toHaveBeenCalledWith(3, expect.objectContaining({
        streetLine1: '99 Indiranagar 100ft Road',
      }));
      expect(screen.getByText(/99 indiranagar 100ft road/i)).toBeInTheDocument();
    });
  });
});
