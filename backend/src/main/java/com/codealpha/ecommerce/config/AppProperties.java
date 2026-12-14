package com.codealpha.ecommerce.config;

import java.math.BigDecimal;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Strongly-typed externalized application configuration properties.
 */
@ConfigurationProperties(prefix = "app")
public record AppProperties(
        String currency,
        Shipping shipping,
        Jwt jwt,
        Cors cors,
        Admin admin
) {
    public record Shipping(BigDecimal freeThreshold, BigDecimal flatFee) {
    }

    public record Jwt(String secret, long expirationMs) {
    }

    public record Cors(List<String> allowedOrigins) {
    }

    public record Admin(String email, String password, String fullName) {
    }
}
