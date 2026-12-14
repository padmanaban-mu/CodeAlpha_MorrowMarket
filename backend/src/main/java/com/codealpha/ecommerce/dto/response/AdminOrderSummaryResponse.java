package com.codealpha.ecommerce.dto.response;

import com.codealpha.ecommerce.entity.Order;
import com.codealpha.ecommerce.entity.OrderStatus;
import com.codealpha.ecommerce.entity.PaymentMethod;
import com.codealpha.ecommerce.entity.PaymentStatus;
import java.math.BigDecimal;
import java.time.Instant;

/**
 * Administrative order summary row used in order listings and dashboard recent orders.
 */
public record AdminOrderSummaryResponse(
        Long id,
        String orderNumber,
        Long customerId,
        String customerName,
        String customerEmail,
        OrderStatus status,
        PaymentMethod paymentMethod,
        PaymentStatus paymentStatus,
        BigDecimal totalAmount,
        Instant createdAt,
        Instant updatedAt
) {
    public static AdminOrderSummaryResponse from(Order order) {
        return new AdminOrderSummaryResponse(
                order.getId(),
                order.getOrderNumber(),
                order.getUser().getId(),
                order.getUser().getFullName(),
                order.getUser().getEmail(),
                order.getStatus(),
                order.getPaymentMethod(),
                order.getPaymentStatus(),
                order.getTotalAmount(),
                order.getCreatedAt(),
                order.getUpdatedAt()
        );
    }
}
