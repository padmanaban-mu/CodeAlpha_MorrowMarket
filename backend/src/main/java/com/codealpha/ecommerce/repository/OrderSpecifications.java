package com.codealpha.ecommerce.repository;

import com.codealpha.ecommerce.entity.Order;
import com.codealpha.ecommerce.entity.OrderStatus;
import com.codealpha.ecommerce.entity.User;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.StringUtils;

/**
 * Dynamic JPA Specifications for administrative order search and status filtering.
 */
public final class OrderSpecifications {

    private OrderSpecifications() {
    }

    public static Specification<Order> adminOrderFilter(OrderStatus status, String query) {
        return Specification
                .where(fetchUserWhenEntityQuery())
                .and(hasStatus(status))
                .and(matchesOrderOrCustomer(query));
    }

    private static Specification<Order> fetchUserWhenEntityQuery() {
        return (root, cq, cb) -> {
            if (cq != null && Order.class.equals(cq.getResultType())) {
                root.fetch("user", JoinType.INNER);
            }
            return cb.conjunction();
        };
    }

    private static Specification<Order> hasStatus(OrderStatus status) {
        if (status == null) {
            return null;
        }
        return (root, cq, cb) -> cb.equal(root.get("status"), status);
    }

    private static Specification<Order> matchesOrderOrCustomer(String query) {
        if (!StringUtils.hasText(query)) {
            return null;
        }
        String pattern = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
        return (root, cq, cb) -> {
            Join<Order, User> user = root.join("user", JoinType.INNER);
            return cb.or(
                    cb.like(cb.lower(root.get("orderNumber")), pattern),
                    cb.like(cb.lower(user.get("fullName")), pattern),
                    cb.like(cb.lower(user.get("email")), pattern)
            );
        };
    }
}
