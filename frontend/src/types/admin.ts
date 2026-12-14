import type { OrderStatus, PaymentMethod, PaymentStatus } from './order';

export interface AdminOrderSummary {
  id: number;
  orderNumber: string;
  customerId: number;
  customerName: string;
  customerEmail: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  totalAmount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminDashboardResponse {
  totalProducts: number;
  activeProducts: number;
  outOfStockProducts: number;
  lowStockProducts: number;
  lowStockThreshold: number;
  totalCustomers: number;
  totalOrders: number;
  ordersAwaitingProcessing: number;
  totalRevenue: number;
  ordersByStatus: Record<OrderStatus, number>;
  recentOrders: AdminOrderSummary[];
}

export interface AdminProductQueryParams {
  q?: string;
  categoryId?: number;
  active?: boolean;
  lowStock?: boolean;
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'name_asc';
  page?: number;
  size?: number;
}

export interface AdminProductRequest {
  name: string;
  slug?: string;
  sku: string;
  categoryId: number;
  description: string;
  price: number;
  stockQuantity: number;
  imageUrl?: string;
  active: boolean;
}

export interface AdminCategoryRequest {
  name: string;
  slug?: string;
  description?: string;
}

export type InventoryStockStatus = 'OUT_OF_STOCK' | 'LOW_STOCK' | 'IN_STOCK';

export interface InventoryItemResponse {
  productId: number;
  sku: string;
  name: string;
  categoryName: string;
  price: number;
  stockQuantity: number;
  active: boolean;
  stockStatus: InventoryStockStatus;
  updatedAt: string;
}

export interface AdminInventoryQueryParams {
  q?: string;
  categoryId?: number;
  lowStockOnly?: boolean;
  outOfStockOnly?: boolean;
  page?: number;
  size?: number;
}

export interface AdminInventoryResponse {
  lowStockThreshold: number;
  totalProducts: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  items: import('./api').PagedResponse<InventoryItemResponse>;
}

export interface UpdateStockRequest {
  stockQuantity?: number;
  adjustment?: number;
}

export interface AdminOrderCustomerSummary {
  id: number;
  fullName: string;
  email: string;
}

export interface AdminOrderDetailResponse {
  id: number;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  subtotalAmount: number;
  shippingAmount: number;
  totalAmount: number;
  customer: AdminOrderCustomerSummary;
  shippingAddress: import('./order').ShippingAddressSnapshot;
  notes: string | null;
  items: import('./order').OrderItemResponse[];
  allowedNextStatuses: OrderStatus[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminOrderQueryParams {
  status?: OrderStatus;
  q?: string;
  page?: number;
  size?: number;
}

export interface UpdateOrderStatusRequest {
  status: OrderStatus;
}
