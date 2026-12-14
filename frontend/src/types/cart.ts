export interface AddToCartRequest {
  productId: number;
  quantity: number;
}

export interface UpdateCartItemRequest {
  quantity: number;
}

export interface CartItem {
  id: number;
  productId: number;
  productName: string;
  productSlug: string;
  categoryName?: string | null;
  productImageUrl: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  stockQuantity: number;
  available: boolean;
  availabilityMessage: string | null;
}

export interface CartResponse {
  items: CartItem[];
  totalItems: number;
  subtotalAmount: number;
  estimatedShippingAmount: number;
  estimatedTotalAmount: number;
  hasUnavailableItems: boolean;
}
