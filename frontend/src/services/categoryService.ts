import { apiClient } from './apiClient';
import type { Category } from '../types/product';

export const categoryService = {
  async getCategories(): Promise<Category[]> {
    const { data } = await apiClient.get<Category[]>('/categories');
    return data;
  },
};
