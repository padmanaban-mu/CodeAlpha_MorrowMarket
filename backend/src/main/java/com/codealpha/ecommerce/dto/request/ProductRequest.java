package com.codealpha.ecommerce.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

/**
 * Admin request payload for creating or updating a catalog product.
 */
public record ProductRequest(
        @NotBlank(message = "Product name is required")
        @Size(min = 2, max = 200, message = "Product name must be between 2 and 200 characters")
        String name,

        @Size(max = 220, message = "Product slug must not exceed 220 characters")
        @Pattern(
                regexp = "^$|^[a-z0-9]+(?:-[a-z0-9]+)*$",
                message = "Slug must contain only lowercase letters, numbers, and hyphens"
        )
        String slug,

        @NotBlank(message = "SKU is required")
        @Size(min = 2, max = 64, message = "SKU must be between 2 and 64 characters")
        String sku,

        @NotNull(message = "categoryId is required")
        Long categoryId,

        @NotBlank(message = "Description is required")
        @Size(max = 5000, message = "Description must not exceed 5000 characters")
        String description,

        @NotNull(message = "Price is required")
        @DecimalMin(value = "0.01", message = "Price must be greater than 0")
        @Digits(integer = 10, fraction = 2, message = "Price must have at most 10 integer digits and 2 decimals")
        BigDecimal price,

        @NotNull(message = "stockQuantity is required")
        @Min(value = 0, message = "Stock quantity cannot be negative")
        Integer stockQuantity,

        @Size(max = 1000, message = "Image URL must not exceed 1000 characters")
        @Pattern(
                regexp = "^$|^https?://.+",
                message = "Image URL must start with http:// or https://"
        )
        String imageUrl,

        @NotNull(message = "active flag is required")
        Boolean active
) {
}
