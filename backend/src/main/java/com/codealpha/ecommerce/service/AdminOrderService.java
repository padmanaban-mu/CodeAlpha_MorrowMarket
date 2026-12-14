package com.codealpha.ecommerce.service;

import com.codealpha.ecommerce.dto.request.UpdateOrderStatusRequest;
import com.codealpha.ecommerce.dto.response.AdminOrderDetailResponse;
import com.codealpha.ecommerce.dto.response.AdminOrderSummaryResponse;
import com.codealpha.ecommerce.dto.response.PagedResponse;
import com.codealpha.ecommerce.entity.Order;
import com.codealpha.ecommerce.entity.OrderStatus;
import com.codealpha.ecommerce.entity.PaymentMethod;
import com.codealpha.ecommerce.entity.PaymentStatus;
import com.codealpha.ecommerce.exception.ConflictException;
import com.codealpha.ecommerce.exception.InvalidOperationException;
import com.codealpha.ecommerce.exception.ResourceNotFoundException;
import com.codealpha.ecommerce.repository.OrderRepository;
import com.codealpha.ecommerce.repository.OrderSpecifications;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Handles administrative order inspection and state-machine status transitions.
 */
@Service
public class AdminOrderService {

    private static final int MAX_PAGE_SIZE = 50;

    private static final Map<OrderStatus, List<OrderStatus>> PERMITTED_TRANSITIONS = new EnumMap<>(OrderStatus.class);

    static {
        PERMITTED_TRANSITIONS.put(OrderStatus.PENDING, List.of(OrderStatus.CONFIRMED, OrderStatus.CANCELLED));
        PERMITTED_TRANSITIONS.put(OrderStatus.CONFIRMED, List.of(OrderStatus.PROCESSING, OrderStatus.CANCELLED));
        PERMITTED_TRANSITIONS.put(OrderStatus.PROCESSING, List.of(OrderStatus.SHIPPED, OrderStatus.CANCELLED));
        PERMITTED_TRANSITIONS.put(OrderStatus.SHIPPED, List.of(OrderStatus.DELIVERED));
        PERMITTED_TRANSITIONS.put(OrderStatus.DELIVERED, List.of());
        PERMITTED_TRANSITIONS.put(OrderStatus.CANCELLED, List.of());
    }

    private final OrderRepository orderRepository;
    private final OrderService orderService;

    public AdminOrderService(OrderRepository orderRepository, OrderService orderService) {
        this.orderRepository = orderRepository;
        this.orderService = orderService;
    }

    @Transactional(readOnly = true)
    public PagedResponse<AdminOrderSummaryResponse> listOrders(
            OrderStatus status, String query, int page, int size) {
        if (page < 0) {
            throw new InvalidOperationException("Page index must be 0 or greater");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new InvalidOperationException("Page size must be between 1 and " + MAX_PAGE_SIZE);
        }

        Specification<Order> spec = OrderSpecifications.adminOrderFilter(status, query);
        PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt", "id"));
        Page<AdminOrderSummaryResponse> pageData = orderRepository.findAll(spec, pageable)
                .map(AdminOrderSummaryResponse::from);

        return PagedResponse.from(pageData);
    }

    @Transactional(readOnly = true)
    public AdminOrderDetailResponse getOrderDetails(Long orderId) {
        Order order = orderRepository.findWithUserAndItemsById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));
        return AdminOrderDetailResponse.from(order, allowedNextFor(order.getStatus()));
    }

    @Transactional
    public AdminOrderDetailResponse updateOrderStatus(Long orderId, UpdateOrderStatusRequest request) {
        // Lock the order row to serialize concurrent administrative or customer status changes.
        Order order = orderRepository.findByIdWithUserForUpdate(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));

        OrderStatus currentStatus = order.getStatus();
        OrderStatus targetStatus = request.status();

        List<OrderStatus> allowed = allowedNextFor(currentStatus);
        if (!allowed.contains(targetStatus)) {
            throw new ConflictException(
                    "Invalid order status transition from " + currentStatus + " to " + targetStatus
            );
        }

        // Only cancellation restores stock; forward transitions never touch inventory.
        if (targetStatus == OrderStatus.CANCELLED) {
            orderService.restoreOrderStock(order);
            if (order.getPaymentMethod() == PaymentMethod.SIMULATED_CARD
                    && order.getPaymentStatus() == PaymentStatus.PAID) {
                order.setPaymentStatus(PaymentStatus.REFUNDED);
            }
        } else if (targetStatus == OrderStatus.DELIVERED
                && order.getPaymentMethod() == PaymentMethod.CASH_ON_DELIVERY) {
            order.setPaymentStatus(PaymentStatus.PAID);
        }

        order.setStatus(targetStatus);
        Order saved = orderRepository.saveAndFlush(order);
        return AdminOrderDetailResponse.from(saved, allowedNextFor(saved.getStatus()));
    }

    public List<OrderStatus> allowedNextFor(OrderStatus status) {
        return PERMITTED_TRANSITIONS.getOrDefault(status, List.of());
    }
}
