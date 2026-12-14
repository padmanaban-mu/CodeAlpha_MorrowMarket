package com.codealpha.ecommerce.controller;

import com.codealpha.ecommerce.dto.request.UpdateStockRequest;
import com.codealpha.ecommerce.dto.response.AdminInventoryResponse;
import com.codealpha.ecommerce.dto.response.InventoryItemResponse;
import com.codealpha.ecommerce.service.AdminInventoryService;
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
 * Administrative endpoints for inventory inspection and stock adjustments.
 */
@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminInventoryController {

    private final AdminInventoryService adminInventoryService;

    public AdminInventoryController(AdminInventoryService adminInventoryService) {
        this.adminInventoryService = adminInventoryService;
    }

    @GetMapping("/inventory")
    public ResponseEntity<AdminInventoryResponse> getInventory(
            @RequestParam(name = "q", required = false) String query,
            @RequestParam(name = "categoryId", required = false) Long categoryId,
            @RequestParam(name = "lowStockOnly", required = false) Boolean lowStockOnly,
            @RequestParam(name = "outOfStockOnly", required = false) Boolean outOfStockOnly,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "20") int size) {
        return ResponseEntity.ok(adminInventoryService.getInventory(
                query, categoryId, lowStockOnly, outOfStockOnly, page, size
        ));
    }

    @PutMapping("/products/{id}/stock")
    public ResponseEntity<InventoryItemResponse> updateStock(
            @PathVariable Long id,
            @Valid @RequestBody UpdateStockRequest request) {
        return ResponseEntity.ok(adminInventoryService.updateStock(id, request));
    }
}
