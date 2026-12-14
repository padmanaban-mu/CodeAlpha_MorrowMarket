import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import axios from 'axios';
import { cartService } from '../services/cartService';
import type { ApiErrorResponse } from '../types/api';
import type { CartResponse } from '../types/cart';
import { useAuth } from './AuthContext';

interface CartContextValue {
  cart: CartResponse | null;
  cartLoading: boolean;
  cartError: string | null;
  refreshCart: () => Promise<void>;
  addToCart: (productId: number, quantity: number) => Promise<CartResponse>;
  updateItemQuantity: (itemId: number, quantity: number) => Promise<CartResponse>;
  removeItem: (itemId: number) => Promise<CartResponse>;
  clearCart: () => Promise<void>;
  clearLocalCart: () => void;
}

const EMPTY_CART_RESPONSE: CartResponse = {
  items: [],
  totalItems: 0,
  subtotalAmount: 0,
  estimatedShippingAmount: 0,
  estimatedTotalAmount: 0,
  hasUnavailableItems: false,
};

const CartContext = createContext<CartContextValue | undefined>(undefined);

function extractCartErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorResponse>(err)) {
    return err.response?.data?.message || fallback;
  }
  return fallback;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { isCustomer, authLoading } = useAuth();
  const [cart, setCart] = useState<CartResponse | null>(null);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);

  const refreshCart = useCallback(async () => {
    if (!isCustomer) {
      setCart(null);
      setCartError(null);
      return;
    }
    setCartLoading(true);
    setCartError(null);
    try {
      const data = await cartService.getCart();
      setCart(data);
    } catch (err) {
      setCartError(extractCartErrorMessage(err, 'Unable to load your shopping bag right now.'));
    } finally {
      setCartLoading(false);
    }
  }, [isCustomer]);

  useEffect(() => {
    if (authLoading) {
      return;
    }
    if (isCustomer) {
      void refreshCart();
    } else {
      setCart(null);
      setCartError(null);
    }
  }, [authLoading, isCustomer, refreshCart]);

  const addToCart = useCallback(async (productId: number, quantity: number) => {
    const updated = await cartService.addItem({ productId, quantity });
    setCart(updated);
    setCartError(null);
    return updated;
  }, []);

  const updateItemQuantity = useCallback(async (itemId: number, quantity: number) => {
    const updated = await cartService.updateItemQuantity(itemId, { quantity });
    setCart(updated);
    setCartError(null);
    return updated;
  }, []);

  const removeItem = useCallback(async (itemId: number) => {
    const updated = await cartService.removeItem(itemId);
    setCart(updated);
    setCartError(null);
    return updated;
  }, []);

  const clearCart = useCallback(async () => {
    await cartService.clearCart();
    setCart(EMPTY_CART_RESPONSE);
    setCartError(null);
  }, []);

  const clearLocalCart = useCallback(() => {
    setCart(null);
    setCartError(null);
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      cartLoading,
      cartError,
      refreshCart,
      addToCart,
      updateItemQuantity,
      removeItem,
      clearCart,
      clearLocalCart,
    }),
    [
      cart,
      cartLoading,
      cartError,
      refreshCart,
      addToCart,
      updateItemQuantity,
      removeItem,
      clearCart,
      clearLocalCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
