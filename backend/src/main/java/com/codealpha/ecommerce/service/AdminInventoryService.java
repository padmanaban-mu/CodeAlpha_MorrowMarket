package com.codealpha.ecommerce.service;

import com.codealpha.ecommerce.dto.request.UpdateStockRequest;
import com.codealpha.ecommerce.dto.response.AdminInventoryResponse;
import com.codealpha.ecommerce.dto.response.InventoryItemResponse;
import com.codealpha.ecommerce.dto.response.PagedResponse;
import com.codealpha.ecommerce.entity.Product;
import com.codealpha.ecommerce.exception.InvalidOperationException;
import com.codealpha.ecommerce.exception.ResourceNotFoundException;
import com.codealpha.ecommerce.repository.ProductRepository;
import com.codealpha.ecommerce.repository.ProductSpecifications;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Handles administrative inventory inspection and concurrency-safe stock updates.
 */
@Service
public class AdminInventoryService {

    private static final int MAX_PAGE_SIZE = 50;

    private final ProductRepository productRepository;
    private final int lowStockThreshold;

    public AdminInventoryService(
            ProductRepository productRepository,
            @Value("${app.inventory.low-stock-threshold:5}") int lowStockThreshold) {
        this.productRepository = productRepository;
        this.lowStockThreshold = lowStockThreshold;
    }

    @Transactional(readOnly = true)
    public AdminInventoryResponse getInventory(
            String query,
            Long categoryId,
            Boolean lowStockOnly,
            Boolean outOfStockOnly,
            int page,
            int size) {

        if (page < 0) {
            throw new InvalidOperationException("Page index must be 0 or greater");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new InvalidOperationException("Page size must be between 1 and " + MAX_PAGE_SIZE);
        }

        Specification<Product> spec = ProductSpecifications.adminCatalogFilter(
                query, categoryId, null, lowStockOnly, outOfStockOnly, lowStockThreshold
        );

        Page<InventoryItemResponse> itemsPage = productRepository
                .findAll(spec, PageRequest.of(page, size, Sort.by(Sort.Direction.ASC, "stockQuantity", "id")))
                .map(product -> InventoryItemResponse.from(product, lowStockThreshold));

        long totalProducts = productRepository.countByDeletedFalse();
        long lowStockProducts = productRepository.countByDeletedFalseAndStockQuantityBetween(1, lowStockThreshold);
        long outOfStockProducts = productRepository.countByDeletedFalseAndStockQuantity(0);

        return new AdminInventoryResponse(
                lowStockThreshold,
                totalProducts,
                lowStockProducts,
                outOfStockProducts,
                PagedResponse.from(itemsPage)
        );
    }

    @Transactional
    public InventoryItemResponse updateStock(Long productId, UpdateStockRequest request) {
        boolean hasAbsolute = request.stockQuantity() != null;
        boolean hasAdjustment = request.adjustment() != null;

        if (hasAbsolute == hasAdjustment) {
            throw new InvalidOperationException(
                    "Provide either stockQuantity or adjustment, but not both or neither"
            );
        }

        // Acquire PESSIMISTIC_WRITE lock so concurrent checkouts and admin stock updates never race.
        Product product = productRepository.findByIdAndDeletedFalseForUpdate(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + productId));

        int targetStock = hasAbsolute
                ? request.stockQuantity()
                : product.getStockQuantity() + request.adjustment();

        if (targetStock < 0) {
            throw new InvalidOperationException(
                    "Stock quantity cannot be negative (resulting stock would be " + targetStock + ")"
            );
        }

        product.setStockQuantity(targetStock);
        Product saved = productRepository.saveAndFlush(product);
        return InventoryItemResponse.from(saved, lowStockThreshold);
    }
}
