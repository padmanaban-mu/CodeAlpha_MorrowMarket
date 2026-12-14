package com.codealpha.ecommerce.util;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import org.springframework.stereotype.Component;

/**
 * Generates readable, unique order reference numbers (e.g., ORD-20261214-8F3A12).
 */
@Component
public class OrderNumberGenerator {

    private static final String ALPHANUMERIC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.BASIC_ISO_DATE;
    private final SecureRandom random = new SecureRandom();

    public String generate() {
        String datePart = LocalDate.now(ZoneOffset.UTC).format(DATE_FORMAT);
        StringBuilder suffix = new StringBuilder(6);
        for (int i = 0; i < 6; i++) {
            suffix.append(ALPHANUMERIC.charAt(random.nextInt(ALPHANUMERIC.length())));
        }
        return "ORD-" + datePart + "-" + suffix;
    }
}
