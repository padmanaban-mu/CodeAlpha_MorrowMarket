package com.codealpha.ecommerce.dto.response;

import com.codealpha.ecommerce.entity.Order;
import com.codealpha.ecommerce.entity.OrderStatus;
import com.codealpha.ecommerce.entity.PaymentMethod;
import com.codealpha.ecommerce.entity.PaymentStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Detailed customer order representation with immutable shipping and line-item snapshots.
 */
public record OrderResponse(
        Long id,
        String orderNumber,
        OrderStatus status,
        PaymentMethod paymentMethod,
        PaymentStatus paymentStatus,
        BigDecimal subtotalAmount,
        BigDecimal shippingAmount,
        BigDecimal totalAmount,
        ShippingAddressSnapshot shippingAddress,
        String notes,
        List<OrderItemResponse> items,
        Instant createdAt,
        Instant updatedAt
) {
    public record ShippingAddressSnapshot(
            String recipientName,
            String phone,
            String streetLine1,
            String streetLine2,
            String city,
            String state,
            String postalCode,
            String country
    ) {
    }

    public static OrderResponse from(Order order) {
        ShippingAddressSnapshot addressSnapshot = new ShippingAddressSnapshot(
                order.getShippingRecipientName(),
                order.getShippingPhone(),
                order.getShippingStreetLine1(),
                order.getShippingStreetLine2(),
                order.getShippingCity(),
                order.getShippingState(),
                order.getShippingPostalCode(),
                order.getShippingCountry()
        );

        List<OrderItemResponse> itemResponses = order.getItems().stream()
                .map(OrderItemResponse::from)
                .toList();

        return new OrderResponse(
                order.getId(),
                order.getOrderNumber(),
                order.getStatus(),
                order.getPaymentMethod(),
                order.getPaymentStatus(),
                order.getSubtotalAmount(),
                order.getShippingAmount(),
                order.getTotalAmount(),
                addressSnapshot,
                order.getNotes(),
                itemResponses,
                order.getCreatedAt(),
                order.getUpdatedAt()
        );
    }
}
