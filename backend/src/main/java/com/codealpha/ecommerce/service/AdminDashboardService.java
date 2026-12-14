package com.codealpha.ecommerce.service;

import com.codealpha.ecommerce.dto.response.AdminDashboardResponse;
import com.codealpha.ecommerce.dto.response.AdminOrderSummaryResponse;
import com.codealpha.ecommerce.entity.OrderStatus;
import com.codealpha.ecommerce.entity.Role;
import com.codealpha.ecommerce.repository.OrderRepository;
import com.codealpha.ecommerce.repository.ProductRepository;
import com.codealpha.ecommerce.repository.UserRepository;
import com.codealpha.ecommerce.util.ShippingCalculator;
import java.math.BigDecimal;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Computes live database-derived KPI metrics and recent order activity for administrators.
 */
@Service
public class AdminDashboardService {

    private static final int RECENT_ORDERS_LIMIT = 5;

    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private final ShippingCalculator shippingCalculator;
    private final int lowStockThreshold;

    public AdminDashboardService(
            ProductRepository productRepository,
            UserRepository userRepository,
            OrderRepository orderRepository,
            ShippingCalculator shippingCalculator,
            @Value("${app.inventory.low-stock-threshold:5}") int lowStockThreshold) {
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.orderRepository = orderRepository;
        this.shippingCalculator = shippingCalculator;
        this.lowStockThreshold = lowStockThreshold;
    }

    @Transactional(readOnly = true)
    public AdminDashboardResponse getDashboardMetrics() {
        long totalProducts = productRepository.countByDeletedFalse();
        long activeProducts = productRepository.countByDeletedFalseAndActiveTrue();
        long outOfStockProducts = productRepository.countByDeletedFalseAndStockQuantity(0);
        long lowStockProducts = productRepository.countByDeletedFalseAndStockQuantityBetween(1, lowStockThreshold);
        long totalCustomers = userRepository.countByRole(Role.CUSTOMER);
        long totalOrders = orderRepository.count();
        long awaitingProcessing = orderRepository.countByStatusIn(
                List.of(OrderStatus.PENDING, OrderStatus.CONFIRMED)
        );

        BigDecimal totalRevenue = shippingCalculator.scale(orderRepository.sumRevenueExcludingCancelled());

        Map<OrderStatus, Long> ordersByStatus = new EnumMap<>(OrderStatus.class);
        for (OrderStatus status : OrderStatus.values()) {
            ordersByStatus.put(status, 0L);
        }
        for (Object[] row : orderRepository.countGroupedByStatus()) {
            OrderStatus status = (OrderStatus) row[0];
            Long count = ((Number) row[1]).longValue();
            ordersByStatus.put(status, count);
        }

        List<AdminOrderSummaryResponse> recentOrders = orderRepository
                .findRecentWithUser(PageRequest.of(0, RECENT_ORDERS_LIMIT))
                .stream()
                .map(AdminOrderSummaryResponse::from)
                .toList();

        return new AdminDashboardResponse(
                totalProducts,
                activeProducts,
                outOfStockProducts,
                lowStockProducts,
                lowStockThreshold,
                totalCustomers,
                totalOrders,
                awaitingProcessing,
                totalRevenue,
                ordersByStatus,
                recentOrders
        );
    }
}
