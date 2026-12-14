package com.codealpha.ecommerce.dto.response;

/**
 * Administrative inventory overview response including counts and paginated stock items.
 */
public record AdminInventoryResponse(
        int lowStockThreshold,
        long totalProducts,
        long lowStockProducts,
        long outOfStockProducts,
        PagedResponse<InventoryItemResponse> items
) {
}
