import { apiClient } from './apiClient';
import type { AddToCartRequest, CartResponse, UpdateCartItemRequest } from '../types/cart';

export const cartService = {
  async getCart(): Promise<CartResponse> {
    const { data } = await apiClient.get<CartResponse>('/cart');
    return data;
  },

  async addItem(payload: AddToCartRequest): Promise<CartResponse> {
    const { data } = await apiClient.post<CartResponse>('/cart/items', payload);
    return data;
  },

  async updateItemQuantity(itemId: number, payload: UpdateCartItemRequest): Promise<CartResponse> {
    const { data } = await apiClient.put<CartResponse>(`/cart/items/${itemId}`, payload);
    return data;
  },

  async removeItem(itemId: number): Promise<CartResponse> {
    const { data } = await apiClient.delete<CartResponse>(`/cart/items/${itemId}`);
    return data;
  },

  async clearCart(): Promise<void> {
    await apiClient.delete('/cart');
  },
};
