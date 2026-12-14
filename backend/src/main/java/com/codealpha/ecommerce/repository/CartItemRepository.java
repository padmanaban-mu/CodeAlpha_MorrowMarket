package com.codealpha.ecommerce.repository;

import com.codealpha.ecommerce.entity.CartItem;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CartItemRepository extends JpaRepository<CartItem, Long> {

    List<CartItem> findAllByUserIdOrderByCreatedAtAscIdAsc(Long userId);

    @Query("SELECT ci FROM CartItem ci JOIN FETCH ci.product p JOIN FETCH p.category WHERE ci.user.id = :userId ORDER BY ci.createdAt ASC, ci.id ASC")
    List<CartItem> findAllByUserIdWithProductOrderByCreatedAtAsc(@Param("userId") Long userId);

    Optional<CartItem> findByUserIdAndProductId(Long userId, Long productId);

    @Query("SELECT ci FROM CartItem ci JOIN FETCH ci.user u JOIN FETCH ci.product p WHERE ci.id = :id")
    Optional<CartItem> findByIdWithUserAndProduct(@Param("id") Long id);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM CartItem ci WHERE ci.user.id = :userId")
    void deleteAllByUserId(@Param("userId") Long userId);

    @Modifying(flushAutomatically = true)
    @Query("DELETE FROM CartItem ci WHERE ci.product.id = :productId")
    void deleteAllByProductId(@Param("productId") Long productId);
}
