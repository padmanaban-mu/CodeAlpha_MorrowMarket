package com.codealpha.ecommerce.controller;

import com.codealpha.ecommerce.dto.request.UpdateOrderStatusRequest;
import com.codealpha.ecommerce.dto.response.AdminOrderDetailResponse;
import com.codealpha.ecommerce.dto.response.AdminOrderSummaryResponse;
import com.codealpha.ecommerce.dto.response.PagedResponse;
import com.codealpha.ecommerce.entity.OrderStatus;
import com.codealpha.ecommerce.service.AdminOrderService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Administrative endpoints for reviewing customer orders and updating fulfillment status.
 */
@RestController
@RequestMapping("/api/v1/admin/orders")
@PreAuthorize("hasRole('ADMIN')")
public class AdminOrderController {

    private final AdminOrderService adminOrderService;

    public AdminOrderController(AdminOrderService adminOrderService) {
        this.adminOrderService = adminOrderService;
    }

    @GetMapping
    public ResponseEntity<PagedResponse<AdminOrderSummaryResponse>> listOrders(
            @RequestParam(name = "status", required = false) OrderStatus status,
            @RequestParam(name = "q", required = false) String query,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "12") int size) {
        return ResponseEntity.ok(adminOrderService.listOrders(status, query, page, size));
    }

    @GetMapping("/{id}")
    public ResponseEntity<AdminOrderDetailResponse> getOrderDetails(@PathVariable Long id) {
        return ResponseEntity.ok(adminOrderService.getOrderDetails(id));
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<AdminOrderDetailResponse> updateOrderStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateOrderStatusRequest request) {
        return ResponseEntity.ok(adminOrderService.updateOrderStatus(id, request));
    }
}
