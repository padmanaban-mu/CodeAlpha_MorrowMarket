import type { AddressRequest } from './address';

export type PaymentMethod = 'CASH_ON_DELIVERY' | 'SIMULATED_CARD';
export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
export type PaymentStatus = 'PENDING' | 'PAID' | 'REFUNDED';

export interface CheckoutRequest {
  addressId: number | null;
  shippingAddress: AddressRequest | null;
  saveAddress: boolean;
  paymentMethod: PaymentMethod;
  notes: string | null;
}

export interface ShippingAddressSnapshot {
  recipientName: string;
  phone: string;
  streetLine1: string;
  streetLine2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface OrderItemResponse {
  id: number;
  productId: number;
  productName: string;
  productSku: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderResponse {
  id: number;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  subtotalAmount: number;
  shippingAmount: number;
  totalAmount: number;
  shippingAddress: ShippingAddressSnapshot;
  notes: string | null;
  items: OrderItemResponse[];
  createdAt: string;
  updatedAt: string;
}
