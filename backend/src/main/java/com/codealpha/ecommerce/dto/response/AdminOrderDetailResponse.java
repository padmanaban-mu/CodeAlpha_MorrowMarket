package com.codealpha.ecommerce.dto.response;

import com.codealpha.ecommerce.entity.Order;
import com.codealpha.ecommerce.entity.OrderStatus;
import com.codealpha.ecommerce.entity.PaymentMethod;
import com.codealpha.ecommerce.entity.PaymentStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Detailed administrative order view including customer profile, shipping snapshot, and permitted next statuses.
 */
public record AdminOrderDetailResponse(
        Long id,
        String orderNumber,
        OrderStatus status,
        PaymentMethod paymentMethod,
        PaymentStatus paymentStatus,
        BigDecimal subtotalAmount,
        BigDecimal shippingAmount,
        BigDecimal totalAmount,
        CustomerSummary customer,
        OrderResponse.ShippingAddressSnapshot shippingAddress,
        String notes,
        List<OrderItemResponse> items,
        List<OrderStatus> allowedNextStatuses,
        Instant createdAt,
        Instant updatedAt
) {
    public record CustomerSummary(Long id, String fullName, String email) {
    }

    public static AdminOrderDetailResponse from(Order order, List<OrderStatus> allowedNextStatuses) {
        return new AdminOrderDetailResponse(
                order.getId(),
                order.getOrderNumber(),
                order.getStatus(),
                order.getPaymentMethod(),
                order.getPaymentStatus(),
                order.getSubtotalAmount(),
                order.getShippingAmount(),
                order.getTotalAmount(),
                new CustomerSummary(
                        order.getUser().getId(),
                        order.getUser().getFullName(),
                        order.getUser().getEmail()
                ),
                new OrderResponse.ShippingAddressSnapshot(
                        order.getShippingRecipientName(),
                        order.getShippingPhone(),
                        order.getShippingStreetLine1(),
                        order.getShippingStreetLine2(),
                        order.getShippingCity(),
                        order.getShippingState(),
                        order.getShippingPostalCode(),
                        order.getShippingCountry()
                ),
                order.getNotes(),
                order.getItems().stream().map(OrderItemResponse::from).toList(),
                allowedNextStatuses,
                order.getCreatedAt(),
                order.getUpdatedAt()
        );
    }
}
