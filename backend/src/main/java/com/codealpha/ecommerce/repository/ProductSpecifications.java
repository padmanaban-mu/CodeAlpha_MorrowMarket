package com.codealpha.ecommerce.repository;

import com.codealpha.ecommerce.entity.Product;
import jakarta.persistence.criteria.JoinType;
import java.math.BigDecimal;
import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.StringUtils;

/**
 * Dynamic JPA Specifications for public storefront and admin catalog filtering.
 */
public final class ProductSpecifications {

    private ProductSpecifications() {
    }

    public static Specification<Product> publicCatalogFilter(
            String query,
            Long categoryId,
            String categorySlug,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            boolean inStockOnly) {

        return Specification
                .where(isActiveAndNotDeleted())
                .and(matchesKeyword(query))
                .and(hasCategoryId(categoryId))
                .and(hasCategorySlug(categorySlug))
                .and(priceAtLeast(minPrice))
                .and(priceAtMost(maxPrice))
                .and(inStockOnly ? hasPositiveStock() : null);
    }

    public static Specification<Product> adminCatalogFilter(
            String query,
            Long categoryId,
            Boolean active,
            Boolean lowStock,
            Boolean outOfStock,
            int lowStockThreshold) {

        return Specification
                .where(isNotDeleted())
                .and(matchesKeyword(query))
                .and(hasCategoryId(categoryId))
                .and(hasActiveFlag(active))
                .and(Boolean.TRUE.equals(lowStock) ? isLowStock(lowStockThreshold) : null)
                .and(Boolean.TRUE.equals(outOfStock) ? isOutOfStock() : null);
    }

    private static Specification<Product> isActiveAndNotDeleted() {
        return (root, cq, cb) -> {
            if (cq != null && Product.class.equals(cq.getResultType())) {
                root.fetch("category", JoinType.INNER);
            }
            return cb.and(cb.isTrue(root.get("active")), cb.isFalse(root.get("deleted")));
        };
    }

    private static Specification<Product> isNotDeleted() {
        return (root, cq, cb) -> {
            if (cq != null && Product.class.equals(cq.getResultType())) {
                root.fetch("category", JoinType.INNER);
            }
            return cb.isFalse(root.get("deleted"));
        };
    }

    private static Specification<Product> matchesKeyword(String query) {
        if (!StringUtils.hasText(query)) {
            return null;
        }
        String pattern = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
        return (root, cq, cb) -> cb.or(
                cb.like(cb.lower(root.get("name")), pattern),
                cb.like(cb.lower(root.get("description")), pattern),
                cb.like(cb.lower(root.get("sku")), pattern)
        );
    }

    private static Specification<Product> hasCategoryId(Long categoryId) {
        if (categoryId == null) {
            return null;
        }
        return (root, cq, cb) -> cb.equal(root.get("category").get("id"), categoryId);
    }

    private static Specification<Product> hasCategorySlug(String categorySlug) {
        if (!StringUtils.hasText(categorySlug)) {
            return null;
        }
        String normalizedSlug = categorySlug.trim().toLowerCase(Locale.ROOT);
        return (root, cq, cb) -> cb.equal(cb.lower(root.get("category").get("slug")), normalizedSlug);
    }

    private static Specification<Product> hasActiveFlag(Boolean active) {
        if (active == null) {
            return null;
        }
        return (root, cq, cb) -> cb.equal(root.get("active"), active);
    }

    private static Specification<Product> priceAtLeast(BigDecimal minPrice) {
        if (minPrice == null) {
            return null;
        }
        return (root, cq, cb) -> cb.greaterThanOrEqualTo(root.get("price"), minPrice);
    }

    private static Specification<Product> priceAtMost(BigDecimal maxPrice) {
        if (maxPrice == null) {
            return null;
        }
        return (root, cq, cb) -> cb.lessThanOrEqualTo(root.get("price"), maxPrice);
    }

    private static Specification<Product> hasPositiveStock() {
        return (root, cq, cb) -> cb.greaterThan(root.get("stockQuantity"), 0);
    }

    private static Specification<Product> isLowStock(int threshold) {
        return (root, cq, cb) -> cb.and(
                cb.greaterThan(root.get("stockQuantity"), 0),
                cb.lessThanOrEqualTo(root.get("stockQuantity"), threshold)
        );
    }

    private static Specification<Product> isOutOfStock() {
        return (root, cq, cb) -> cb.equal(root.get("stockQuantity"), 0);
    }
}
