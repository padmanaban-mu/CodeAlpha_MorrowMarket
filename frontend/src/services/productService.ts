import { apiClient } from './apiClient';
import type { PagedResponse } from '../types/api';
import type { Product, ProductQueryParams } from '../types/product';

export const productService = {
  async getProducts(params: ProductQueryParams = {}): Promise<PagedResponse<Product>> {
    const { data } = await apiClient.get<PagedResponse<Product>>('/products', { params });
    return data;
  },

  async getProductById(id: number): Promise<Product> {
    const { data } = await apiClient.get<Product>(`/products/${id}`);
    return data;
  },
};
