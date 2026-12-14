package com.codealpha.ecommerce.dto.response;

import com.codealpha.ecommerce.entity.Product;
import java.math.BigDecimal;
import java.time.Instant;

/**
 * Administrative inventory line-item representation.
 */
public record InventoryItemResponse(
        Long productId,
        String sku,
        String name,
        String categoryName,
        BigDecimal price,
        Integer stockQuantity,
        boolean active,
        String stockStatus,
        Instant updatedAt
) {
    public static InventoryItemResponse from(Product product, int lowStockThreshold) {
        String status;
        if (product.getStockQuantity() <= 0) {
            status = "OUT_OF_STOCK";
        } else if (product.getStockQuantity() <= lowStockThreshold) {
            status = "LOW_STOCK";
        } else {
            status = "IN_STOCK";
        }
        return new InventoryItemResponse(
                product.getId(),
                product.getSku(),
                product.getName(),
                product.getCategory().getName(),
                product.getPrice(),
                product.getStockQuantity(),
                product.isActive(),
                status,
                product.getUpdatedAt()
        );
    }
}
