package com.codealpha.ecommerce.service;

import com.codealpha.ecommerce.dto.request.ProductAvailabilityRequest;
import com.codealpha.ecommerce.dto.request.ProductRequest;
import com.codealpha.ecommerce.dto.response.PagedResponse;
import com.codealpha.ecommerce.dto.response.ProductResponse;
import com.codealpha.ecommerce.entity.Category;
import com.codealpha.ecommerce.entity.Product;
import com.codealpha.ecommerce.exception.DuplicateResourceException;
import com.codealpha.ecommerce.exception.InvalidOperationException;
import com.codealpha.ecommerce.exception.ResourceNotFoundException;
import com.codealpha.ecommerce.repository.CartItemRepository;
import com.codealpha.ecommerce.repository.CategoryRepository;
import com.codealpha.ecommerce.repository.ProductRepository;
import com.codealpha.ecommerce.repository.ProductSpecifications;
import com.codealpha.ecommerce.util.ShippingCalculator;
import com.codealpha.ecommerce.util.SlugUtils;
import java.math.BigDecimal;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Handles public product catalog browsing and administrative product lifecycle operations.
 */
@Service
public class ProductService {

    private static final int MAX_PAGE_SIZE = 50;

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final CartItemRepository cartItemRepository;
    private final ShippingCalculator shippingCalculator;
    private final int lowStockThreshold;

    public ProductService(
            ProductRepository productRepository,
            CategoryRepository categoryRepository,
            CartItemRepository cartItemRepository,
            ShippingCalculator shippingCalculator,
            @Value("${app.inventory.low-stock-threshold:5}") int lowStockThreshold) {
        this.productRepository = productRepository;
        this.categoryRepository = categoryRepository;
        this.cartItemRepository = cartItemRepository;
        this.shippingCalculator = shippingCalculator;
        this.lowStockThreshold = lowStockThreshold;
    }

    @Transactional(readOnly = true)
    public PagedResponse<ProductResponse> getPublicProducts(
            String query,
            Long categoryId,
            String categorySlug,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            boolean inStockOnly,
            String sortParam,
            int page,
            int size) {

        validatePagination(page, size);
        validatePriceBounds(minPrice, maxPrice);
        Sort sort = resolveSort(sortParam);
        Pageable pageable = PageRequest.of(page, size, sort);

        Specification<Product> spec = ProductSpecifications.publicCatalogFilter(
                query, categoryId, categorySlug, minPrice, maxPrice, inStockOnly
        );

        Page<ProductResponse> resultPage = productRepository.findAll(spec, pageable)
                .map(ProductResponse::from);

        return PagedResponse.from(resultPage);
    }

    @Transactional(readOnly = true)
    public ProductResponse getPublicProductById(Long id) {
        Product product = productRepository.findByIdAndActiveTrueAndDeletedFalse(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));
        return ProductResponse.from(product);
    }

    @Transactional(readOnly = true)
    public PagedResponse<ProductResponse> getAdminProducts(
            String query,
            Long categoryId,
            Boolean active,
            Boolean lowStock,
            String sortParam,
            int page,
            int size) {

        validatePagination(page, size);
        Sort sort = resolveSort(sortParam);
        Pageable pageable = PageRequest.of(page, size, sort);

        Specification<Product> spec = ProductSpecifications.adminCatalogFilter(
                query, categoryId, active, lowStock, null, lowStockThreshold
        );

        Page<ProductResponse> resultPage = productRepository.findAll(spec, pageable)
                .map(ProductResponse::from);

        return PagedResponse.from(resultPage);
    }

    @Transactional(readOnly = true)
    public ProductResponse getAdminProductById(Long id) {
        Product product = productRepository.findByIdAndDeletedFalse(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));
        return ProductResponse.from(product);
    }

    @Transactional
    public ProductResponse createProduct(ProductRequest request) {
        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Category not found with id: " + request.categoryId()));

        String normalizedSku = request.sku().trim().toUpperCase(Locale.ROOT);
        String resolvedSlug = resolveSlug(request.slug(), request.name());

        if (productRepository.existsBySkuIgnoreCase(normalizedSku)) {
            throw new DuplicateResourceException("Product with SKU '" + normalizedSku + "' already exists");
        }
        if (productRepository.existsBySlugIgnoreCase(resolvedSlug)) {
            throw new DuplicateResourceException("Product with slug '" + resolvedSlug + "' already exists");
        }

        Product product = new Product();
        applyProductFields(product, request, category, normalizedSku, resolvedSlug);
        product.setDeleted(false);

        return ProductResponse.from(productRepository.save(product));
    }

    @Transactional
    public ProductResponse updateProduct(Long id, ProductRequest request) {
        Product product = productRepository.findByIdAndDeletedFalseForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));

        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Category not found with id: " + request.categoryId()));

        String normalizedSku = request.sku().trim().toUpperCase(Locale.ROOT);
        String resolvedSlug = resolveSlug(request.slug(), request.name());

        if (productRepository.existsBySkuIgnoreCaseAndIdNot(normalizedSku, id)) {
            throw new DuplicateResourceException("Product with SKU '" + normalizedSku + "' already exists");
        }
        if (productRepository.existsBySlugIgnoreCaseAndIdNot(resolvedSlug, id)) {
            throw new DuplicateResourceException("Product with slug '" + resolvedSlug + "' already exists");
        }

        applyProductFields(product, request, category, normalizedSku, resolvedSlug);
        return ProductResponse.from(productRepository.save(product));
    }

    @Transactional
    public ProductResponse updateAvailability(Long id, ProductAvailabilityRequest request) {
        Product product = productRepository.findByIdAndDeletedFalseForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));

        product.setActive(request.active());
        return ProductResponse.from(productRepository.save(product));
    }

    @Transactional
    public void softDeleteProduct(Long id) {
        Product product = productRepository.findByIdAndDeletedFalseForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));

        // Soft-delete preserves historical order_items references while removing from open carts.
        product.setDeleted(true);
        product.setActive(false);
        productRepository.save(product);
        cartItemRepository.deleteAllByProductId(id);
    }

    private void applyProductFields(
            Product product,
            ProductRequest request,
            Category category,
            String normalizedSku,
            String resolvedSlug) {
        product.setCategory(category);
        product.setName(request.name().trim());
        product.setSlug(resolvedSlug);
        product.setSku(normalizedSku);
        product.setDescription(request.description().trim());
        product.setPrice(shippingCalculator.scale(request.price()));
        product.setStockQuantity(request.stockQuantity());
        product.setImageUrl(StringUtils.hasText(request.imageUrl()) ? request.imageUrl().trim() : null);
        product.setActive(request.active());
    }

    private String resolveSlug(String requestedSlug, String name) {
        String raw = StringUtils.hasText(requestedSlug) ? requestedSlug : name;
        String slug = SlugUtils.toSlug(raw);
        if (!StringUtils.hasText(slug)) {
            throw new InvalidOperationException("Could not derive a valid product slug");
        }
        return slug;
    }

    private void validatePagination(int page, int size) {
        if (page < 0) {
            throw new InvalidOperationException("Page index must be 0 or greater");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new InvalidOperationException("Page size must be between 1 and " + MAX_PAGE_SIZE);
        }
    }

    private void validatePriceBounds(BigDecimal minPrice, BigDecimal maxPrice) {
        if (minPrice != null && minPrice.compareTo(BigDecimal.ZERO) < 0) {
            throw new InvalidOperationException("minPrice cannot be negative");
        }
        if (maxPrice != null && maxPrice.compareTo(BigDecimal.ZERO) < 0) {
            throw new InvalidOperationException("maxPrice cannot be negative");
        }
        if (minPrice != null && maxPrice != null && minPrice.compareTo(maxPrice) > 0) {
            throw new InvalidOperationException("minPrice cannot be greater than maxPrice");
        }
    }

    private Sort resolveSort(String sortParam) {
        if (!StringUtils.hasText(sortParam)) {
            return Sort.by(Sort.Direction.DESC, "createdAt", "id");
        }
        return switch (sortParam.trim().toLowerCase()) {
            case "newest" -> Sort.by(Sort.Direction.DESC, "createdAt", "id");
            case "price_asc" -> Sort.by(Sort.Direction.ASC, "price", "id");
            case "price_desc" -> Sort.by(Sort.Direction.DESC, "price", "id");
            case "name_asc" -> Sort.by(Sort.Direction.ASC, "name", "id");
            default -> throw new InvalidOperationException(
                    "Invalid sort parameter. Allowed values: newest, price_asc, price_desc, name_asc"
            );
        };
    }
}
