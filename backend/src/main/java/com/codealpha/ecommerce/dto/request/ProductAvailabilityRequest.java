package com.codealpha.ecommerce.dto.request;

import jakarta.validation.constraints.NotNull;

/**
 * Admin request payload to toggle a product's storefront availability.
 */
public record ProductAvailabilityRequest(
        @NotNull(message = "active flag is required")
        Boolean active
) {
}
