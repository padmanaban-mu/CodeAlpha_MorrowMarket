package com.codealpha.ecommerce.util;

import com.codealpha.ecommerce.config.AppProperties;
import java.math.BigDecimal;
import java.math.RoundingMode;
import org.springframework.stereotype.Component;

/**
 * Centralizes INR shipping fee and monetary rounding calculations.
 */
@Component
public class ShippingCalculator {

    private final BigDecimal freeThreshold;
    private final BigDecimal flatFee;

    public ShippingCalculator(AppProperties appProperties) {
        AppProperties.Shipping shipping = appProperties.shipping();
        this.freeThreshold = (shipping != null && shipping.freeThreshold() != null)
                ? shipping.freeThreshold()
                : new BigDecimal("999.00");
        this.flatFee = (shipping != null && shipping.flatFee() != null)
                ? shipping.flatFee()
                : new BigDecimal("49.00");
    }

    public BigDecimal calculateShipping(BigDecimal subtotal) {
        BigDecimal normalizedSubtotal = scale(subtotal);
        if (normalizedSubtotal.compareTo(BigDecimal.ZERO) <= 0) {
            return scale(BigDecimal.ZERO);
        }
        if (normalizedSubtotal.compareTo(freeThreshold) >= 0) {
            return scale(BigDecimal.ZERO);
        }
        return scale(flatFee);
    }

    public BigDecimal scale(BigDecimal amount) {
        return (amount == null ? BigDecimal.ZERO : amount).setScale(2, RoundingMode.HALF_UP);
    }
}
