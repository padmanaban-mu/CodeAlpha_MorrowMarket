package com.codealpha.ecommerce.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Admin request payload for creating or updating a category.
 */
public record CategoryRequest(
        @NotBlank(message = "Category name is required")
        @Size(min = 2, max = 100, message = "Category name must be between 2 and 100 characters")
        String name,

        @Size(max = 120, message = "Category slug must not exceed 120 characters")
        @Pattern(
                regexp = "^$|^[a-z0-9]+(?:-[a-z0-9]+)*$",
                message = "Slug must contain only lowercase letters, numbers, and hyphens"
        )
        String slug,

        @Size(max = 1000, message = "Description must not exceed 1000 characters")
        String description
) {
}
