package com.codealpha.ecommerce.dto.response;

import com.codealpha.ecommerce.entity.Product;
import java.math.BigDecimal;
import java.time.Instant;

/**
 * Public catalog product representation.
 */
public record ProductResponse(
        Long id,
        String name,
        String slug,
        String sku,
        String description,
        BigDecimal price,
        Integer stockQuantity,
        String imageUrl,
        boolean active,
        boolean inStock,
        CategoryResponse category,
        Instant createdAt
) {
    public static ProductResponse from(Product product) {
        boolean availableStock = product.isActive() && !product.isDeleted() && product.getStockQuantity() > 0;
        return new ProductResponse(
                product.getId(),
                product.getName(),
                product.getSlug(),
                product.getSku(),
                product.getDescription(),
                product.getPrice(),
                product.getStockQuantity(),
                product.getImageUrl(),
                product.isActive(),
                availableStock,
                CategoryResponse.from(product.getCategory()),
                product.getCreatedAt()
        );
    }
}
