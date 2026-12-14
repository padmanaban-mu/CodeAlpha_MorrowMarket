import { apiClient } from './apiClient';
import type { Address, AddressRequest } from '../types/address';

export const addressService = {
  async listAddresses(): Promise<Address[]> {
    const { data } = await apiClient.get<Address[]>('/addresses');
    return data;
  },

  async createAddress(payload: AddressRequest): Promise<Address> {
    const { data } = await apiClient.post<Address>('/addresses', payload);
    return data;
  },

  async updateAddress(id: number, payload: AddressRequest): Promise<Address> {
    const { data } = await apiClient.put<Address>(`/addresses/${id}`, payload);
    return data;
  },

  async deleteAddress(id: number): Promise<void> {
    await apiClient.delete(`/addresses/${id}`);
  },
};
