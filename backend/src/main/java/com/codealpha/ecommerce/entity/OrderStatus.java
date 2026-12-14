package com.codealpha.ecommerce.entity;

/**
 * Lifecycle states of a customer order.
 */
public enum OrderStatus {
    PENDING,
    CONFIRMED,
    PROCESSING,
    SHIPPED,
    DELIVERED,
    CANCELLED
}
