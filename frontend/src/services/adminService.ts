import { apiClient } from './apiClient';
import type { PagedResponse } from '../types/api';
import type { Category, Product } from '../types/product';
import type {
  AdminCategoryRequest,
  AdminDashboardResponse,
  AdminInventoryQueryParams,
  AdminInventoryResponse,
  AdminOrderDetailResponse,
  AdminOrderQueryParams,
  AdminOrderSummary,
  AdminProductQueryParams,
  AdminProductRequest,
  InventoryItemResponse,
  UpdateOrderStatusRequest,
  UpdateStockRequest,
} from '../types/admin';

export const adminService = {
  async getDashboard(): Promise<AdminDashboardResponse> {
    const { data } = await apiClient.get<AdminDashboardResponse>('/admin/dashboard');
    return data;
  },

  async getAdminCategories(): Promise<Category[]> {
    const { data } = await apiClient.get<Category[]>('/admin/categories');
    return data;
  },

  async createCategory(payload: AdminCategoryRequest): Promise<Category> {
    const { data } = await apiClient.post<Category>('/admin/categories', payload);
    return data;
  },

  async updateCategory(id: number, payload: AdminCategoryRequest): Promise<Category> {
    const { data } = await apiClient.put<Category>(`/admin/categories/${id}`, payload);
    return data;
  },

  async deleteCategory(id: number): Promise<void> {
    await apiClient.delete(`/admin/categories/${id}`);
  },

  async getProducts(params: AdminProductQueryParams = {}): Promise<PagedResponse<Product>> {
    const cleanParams: Record<string, string | number | boolean> = {};
    if (params.q && params.q.trim()) cleanParams.q = params.q.trim();
    if (params.categoryId !== undefined) cleanParams.categoryId = params.categoryId;
    if (params.active !== undefined) cleanParams.active = params.active;
    if (params.lowStock !== undefined) cleanParams.lowStock = params.lowStock;
    if (params.sort) cleanParams.sort = params.sort;
    if (params.page !== undefined) cleanParams.page = params.page;
    if (params.size !== undefined) cleanParams.size = params.size;

    const { data } = await apiClient.get<PagedResponse<Product>>('/admin/products', {
      params: cleanParams,
    });
    return data;
  },

  async getProductById(id: number): Promise<Product> {
    const { data } = await apiClient.get<Product>(`/admin/products/${id}`);
    return data;
  },

  async createProduct(payload: AdminProductRequest): Promise<Product> {
    const { data } = await apiClient.post<Product>('/admin/products', payload);
    return data;
  },

  async updateProduct(id: number, payload: AdminProductRequest): Promise<Product> {
    const { data } = await apiClient.put<Product>(`/admin/products/${id}`, payload);
    return data;
  },

  async updateProductAvailability(id: number, active: boolean): Promise<Product> {
    const { data } = await apiClient.patch<Product>(`/admin/products/${id}/availability`, {
      active,
    });
    return data;
  },

  async deleteProduct(id: number): Promise<void> {
    await apiClient.delete(`/admin/products/${id}`);
  },

  async getInventory(params: AdminInventoryQueryParams = {}): Promise<AdminInventoryResponse> {
    const cleanParams: Record<string, string | number | boolean> = {};
    if (params.q && params.q.trim()) cleanParams.q = params.q.trim();
    if (params.categoryId !== undefined) cleanParams.categoryId = params.categoryId;
    if (params.lowStockOnly !== undefined) cleanParams.lowStockOnly = params.lowStockOnly;
    if (params.outOfStockOnly !== undefined) cleanParams.outOfStockOnly = params.outOfStockOnly;
    if (params.page !== undefined) cleanParams.page = params.page;
    if (params.size !== undefined) cleanParams.size = params.size;

    const { data } = await apiClient.get<AdminInventoryResponse>('/admin/inventory', {
      params: cleanParams,
    });
    return data;
  },

  async updateProductStock(
    productId: number,
    payload: UpdateStockRequest,
  ): Promise<InventoryItemResponse> {
    const { data } = await apiClient.put<InventoryItemResponse>(
      `/admin/products/${productId}/stock`,
      payload,
    );
    return data;
  },

  async getOrders(
    params: AdminOrderQueryParams = {},
  ): Promise<PagedResponse<AdminOrderSummary>> {
    const cleanParams: Record<string, string | number> = {};
    if (params.status) cleanParams.status = params.status;
    if (params.q && params.q.trim()) cleanParams.q = params.q.trim();
    if (params.page !== undefined) cleanParams.page = params.page;
    if (params.size !== undefined) cleanParams.size = params.size;

    const { data } = await apiClient.get<PagedResponse<AdminOrderSummary>>('/admin/orders', {
      params: cleanParams,
    });
    return data;
  },

  async getOrderById(orderId: number): Promise<AdminOrderDetailResponse> {
    const { data } = await apiClient.get<AdminOrderDetailResponse>(`/admin/orders/${orderId}`);
    return data;
  },

  async updateOrderStatus(
    orderId: number,
    payload: UpdateOrderStatusRequest,
  ): Promise<AdminOrderDetailResponse> {
    const { data } = await apiClient.put<AdminOrderDetailResponse>(
      `/admin/orders/${orderId}/status`,
      payload,
    );
    return data;
  },
};
