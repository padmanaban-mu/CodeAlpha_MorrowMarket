package com.codealpha.ecommerce.dto.response;

import com.codealpha.ecommerce.entity.OrderItem;
import java.math.BigDecimal;

/**
 * Purchase-time snapshot of a line item inside an order.
 */
public record OrderItemResponse(
        Long id,
        Long productId,
        String productName,
        String productSku,
        BigDecimal unitPrice,
        Integer quantity,
        BigDecimal lineTotal
) {
    public static OrderItemResponse from(OrderItem item) {
        return new OrderItemResponse(
                item.getId(),
                item.getProduct().getId(),
                item.getProductName(),
                item.getProductSku(),
                item.getUnitPrice(),
                item.getQuantity(),
                item.getLineTotal()
        );
    }
}
