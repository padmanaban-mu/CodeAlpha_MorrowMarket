package com.codealpha.ecommerce.dto.response;

import java.math.BigDecimal;
import java.util.List;

/**
 * Shopping cart summary with live subtotal, shipping estimate, and unavailability flag.
 */
public record CartResponse(
        List<CartItemResponse> items,
        int totalItems,
        BigDecimal subtotalAmount,
        BigDecimal estimatedShippingAmount,
        BigDecimal estimatedTotalAmount,
        boolean hasUnavailableItems
) {
}
