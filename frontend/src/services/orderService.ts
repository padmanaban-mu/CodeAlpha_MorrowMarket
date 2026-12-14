import { apiClient } from './apiClient';
import type { PagedResponse } from '../types/api';
import type { CheckoutRequest, OrderResponse } from '../types/order';

export const orderService = {
  async placeOrder(payload: CheckoutRequest): Promise<OrderResponse> {
    const { data } = await apiClient.post<OrderResponse>('/orders', payload);
    return data;
  },

  async getOrders(page = 0, size = 10): Promise<PagedResponse<OrderResponse>> {
    const { data } = await apiClient.get<PagedResponse<OrderResponse>>('/orders', {
      params: { page, size },
    });
    return data;
  },

  async getOrderById(id: number): Promise<OrderResponse> {
    const { data } = await apiClient.get<OrderResponse>(`/orders/${id}`);
    return data;
  },

  async cancelOrder(id: number): Promise<OrderResponse> {
    const { data } = await apiClient.post<OrderResponse>(`/orders/${id}/cancel`);
    return data;
  },
};
