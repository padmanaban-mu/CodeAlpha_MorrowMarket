package com.codealpha.ecommerce.dto.request;

/**
 * Admin stock update payload supporting either absolute stockQuantity or relative adjustment delta.
 */
public record UpdateStockRequest(
        Integer stockQuantity,
        Integer adjustment
) {
}
