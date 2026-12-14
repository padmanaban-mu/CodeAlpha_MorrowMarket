package com.codealpha.ecommerce.unit;

import static org.assertj.core.api.Assertions.assertThat;

import com.codealpha.ecommerce.config.AppProperties;
import com.codealpha.ecommerce.util.ShippingCalculator;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;

class ShippingCalculatorTest {

    private final ShippingCalculator calculator = new ShippingCalculator(new AppProperties(
            "INR",
            new AppProperties.Shipping(new BigDecimal("999.00"), new BigDecimal("49.00")),
            new AppProperties.Jwt("secret", 3600000L),
            new AppProperties.Cors(List.of("http://localhost:5173")),
            new AppProperties.Admin("", "", "")
    ));

    @Test
    void calculateShipping_appliesAgreedInrRule() {
        assertThat(calculator.calculateShipping(BigDecimal.ZERO)).isEqualByComparingTo("0.00");
        assertThat(calculator.calculateShipping(new BigDecimal("699.00"))).isEqualByComparingTo("49.00");
        assertThat(calculator.calculateShipping(new BigDecimal("998.99"))).isEqualByComparingTo("49.00");
        assertThat(calculator.calculateShipping(new BigDecimal("999.00"))).isEqualByComparingTo("0.00");
        assertThat(calculator.calculateShipping(new BigDecimal("2499.00"))).isEqualByComparingTo("0.00");
    }
}
