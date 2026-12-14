package com.codealpha.ecommerce.dto.response;

import com.codealpha.ecommerce.entity.OrderStatus;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/**
 * Real-time database-derived KPI summary for the administrative dashboard.
 */
public record AdminDashboardResponse(
        long totalProducts,
        long activeProducts,
        long outOfStockProducts,
        long lowStockProducts,
        int lowStockThreshold,
        long totalCustomers,
        long totalOrders,
        long ordersAwaitingProcessing,
        BigDecimal totalRevenue,
        Map<OrderStatus, Long> ordersByStatus,
        List<AdminOrderSummaryResponse> recentOrders
) {
}
