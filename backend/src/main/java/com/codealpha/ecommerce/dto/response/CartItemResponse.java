package com.codealpha.ecommerce.dto.response;

import java.math.BigDecimal;

/**
 * Line item representation inside a shopping cart response.
 */
public record CartItemResponse(
        Long id,
        Long productId,
        String productName,
        String productSlug,
        String categoryName,
        String productImageUrl,
        BigDecimal unitPrice,
        Integer quantity,
        BigDecimal lineTotal,
        Integer stockQuantity,
        boolean available,
        String availabilityMessage
) {
}
