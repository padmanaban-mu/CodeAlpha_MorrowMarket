package com.codealpha.ecommerce.dto.response;

import com.codealpha.ecommerce.entity.Category;

/**
 * Public category representation.
 */
public record CategoryResponse(
        Long id,
        String name,
        String slug,
        String description
) {
    public static CategoryResponse from(Category category) {
        return new CategoryResponse(
                category.getId(),
                category.getName(),
                category.getSlug(),
                category.getDescription()
        );
    }
}
