package com.codealpha.ecommerce.dto.request;

import com.codealpha.ecommerce.entity.OrderStatus;
import jakarta.validation.constraints.NotNull;

/**
 * Admin request payload to transition an order's lifecycle status.
 */
public record UpdateOrderStatusRequest(
        @NotNull(message = "status is required")
        OrderStatus status
) {
}
