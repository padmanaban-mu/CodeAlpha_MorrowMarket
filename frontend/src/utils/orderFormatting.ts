import type { OrderStatus, PaymentMethod, PaymentStatus } from '../types/order';

export function formatPaymentMethodLabel(method: PaymentMethod): string {
  return method === 'SIMULATED_CARD' ? 'Simulated Card Payment' : 'Cash on Delivery (COD)';
}

export function formatOrderDate(isoTimestamp: string): string {
  return new Date(isoTimestamp).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function getOrderStatusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case 'DELIVERED':
      return 'border-forest/35 bg-forest text-linen';
    case 'CONFIRMED':
    case 'PROCESSING':
    case 'SHIPPED':
      return 'border-sage/70 bg-sage/25 text-forest';
    case 'CANCELLED':
      return 'border-terracotta/50 bg-terracotta/15 text-terracotta';
    case 'PENDING':
    default:
      return 'border-forest/25 bg-sand/70 text-forest';
  }
}

export function getPaymentStatusBadgeClass(status: PaymentStatus): string {
  switch (status) {
    case 'PAID':
      return 'border-sage/70 bg-sage/25 text-forest';
    case 'REFUNDED':
      return 'border-terracotta/50 bg-terracotta/15 text-forest';
    case 'PENDING':
    default:
      return 'border-forest/20 bg-linen text-forest/85';
  }
}
