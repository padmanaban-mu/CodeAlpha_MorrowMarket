package com.codealpha.ecommerce.service;

import com.codealpha.ecommerce.dto.request.AddToCartRequest;
import com.codealpha.ecommerce.dto.request.UpdateCartItemRequest;
import com.codealpha.ecommerce.dto.response.CartItemResponse;
import com.codealpha.ecommerce.dto.response.CartResponse;
import com.codealpha.ecommerce.entity.CartItem;
import com.codealpha.ecommerce.entity.Product;
import com.codealpha.ecommerce.entity.User;
import com.codealpha.ecommerce.exception.InsufficientStockException;
import com.codealpha.ecommerce.exception.ResourceNotFoundException;
import com.codealpha.ecommerce.exception.UnauthorizedAccessException;
import com.codealpha.ecommerce.repository.CartItemRepository;
import com.codealpha.ecommerce.repository.ProductRepository;
import com.codealpha.ecommerce.repository.UserRepository;
import com.codealpha.ecommerce.util.ShippingCalculator;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages authenticated customer shopping carts with server-side pricing and stock validation.
 */
@Service
public class CartService {

    private final CartItemRepository cartItemRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final ShippingCalculator shippingCalculator;

    public CartService(
            CartItemRepository cartItemRepository,
            ProductRepository productRepository,
            UserRepository userRepository,
            ShippingCalculator shippingCalculator) {
        this.cartItemRepository = cartItemRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.shippingCalculator = shippingCalculator;
    }

    @Transactional(readOnly = true)
    public CartResponse getCart(Long userId) {
        List<CartItem> entities = cartItemRepository.findAllByUserIdWithProductOrderByCreatedAtAsc(userId);
        return buildCartResponse(entities);
    }

    @Transactional
    public CartResponse addItem(Long userId, AddToCartRequest request) {
        // Lock the customer row to serialize concurrent cart additions and prevent duplicate-key races.
        User customer = userRepository.findByIdForUpdate(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Product product = productRepository.findByIdAndActiveTrueAndDeletedFalse(request.productId())
                .orElseThrow(() -> new ResourceNotFoundException("Product not found or unavailable"));

        CartItem cartItem = cartItemRepository.findByUserIdAndProductId(userId, product.getId())
                .orElse(null);

        int existingQty = (cartItem != null) ? cartItem.getQuantity() : 0;
        int targetQty = existingQty + request.quantity();

        validateRequestedStock(product, targetQty);

        if (cartItem == null) {
            cartItem = new CartItem();
            cartItem.setUser(customer);
            cartItem.setProduct(product);
        }
        cartItem.setQuantity(targetQty);
        cartItemRepository.saveAndFlush(cartItem);

        return getCart(userId);
    }

    @Transactional
    public CartResponse updateItemQuantity(Long userId, Long itemId, UpdateCartItemRequest request) {
        CartItem cartItem = cartItemRepository.findByIdWithUserAndProduct(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("Cart item not found"));

        if (!cartItem.getUser().getId().equals(userId)) {
            throw new UnauthorizedAccessException("Cannot modify another user's cart item");
        }

        Product product = cartItem.getProduct();
        if (product.isDeleted() || !product.isActive()) {
            throw new InsufficientStockException(
                    "Product '" + product.getName() + "' is no longer available"
            );
        }

        validateRequestedStock(product, request.quantity());
        cartItem.setQuantity(request.quantity());
        cartItemRepository.save(cartItem);

        return getCart(userId);
    }

    @Transactional
    public CartResponse removeItem(Long userId, Long itemId) {
        CartItem cartItem = cartItemRepository.findByIdWithUserAndProduct(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("Cart item not found"));

        if (!cartItem.getUser().getId().equals(userId)) {
            throw new UnauthorizedAccessException("Cannot remove another user's cart item");
        }

        cartItemRepository.delete(cartItem);
        return getCart(userId);
    }

    @Transactional
    public void clearCart(Long userId) {
        cartItemRepository.deleteAllByUserId(userId);
    }

    private void validateRequestedStock(Product product, int requestedQty) {
        if (product.getStockQuantity() <= 0) {
            throw new InsufficientStockException("Product '" + product.getName() + "' is out of stock");
        }
        if (requestedQty > product.getStockQuantity()) {
            throw new InsufficientStockException(
                    "Requested quantity (" + requestedQty + ") exceeds available stock ("
                            + product.getStockQuantity() + ") for '" + product.getName() + "'"
            );
        }
    }

    private CartResponse buildCartResponse(List<CartItem> entities) {
        List<CartItemResponse> itemResponses = new ArrayList<>(entities.size());
        int totalItems = 0;
        BigDecimal subtotal = BigDecimal.ZERO;
        boolean hasUnavailableItems = false;

        for (CartItem item : entities) {
            Product product = item.getProduct();
            BigDecimal unitPrice = shippingCalculator.scale(product.getPrice());
            BigDecimal lineTotal = shippingCalculator.scale(
                    unitPrice.multiply(BigDecimal.valueOf(item.getQuantity()))
            );

            String issue = resolveAvailabilityIssue(product, item.getQuantity());
            boolean available = (issue == null);
            if (!available) {
                hasUnavailableItems = true;
            }

            totalItems += item.getQuantity();
            subtotal = subtotal.add(lineTotal);

            String categoryName = product.getCategory() != null ? product.getCategory().getName() : null;

            itemResponses.add(new CartItemResponse(
                    item.getId(),
                    product.getId(),
                    product.getName(),
                    product.getSlug(),
                    categoryName,
                    product.getImageUrl(),
                    unitPrice,
                    item.getQuantity(),
                    lineTotal,
                    product.getStockQuantity(),
                    available,
                    issue
            ));
        }

        BigDecimal scaledSubtotal = shippingCalculator.scale(subtotal);
        BigDecimal shipping = shippingCalculator.calculateShipping(scaledSubtotal);
        BigDecimal total = shippingCalculator.scale(scaledSubtotal.add(shipping));

        return new CartResponse(
                itemResponses,
                totalItems,
                scaledSubtotal,
                shipping,
                total,
                hasUnavailableItems
        );
    }

    private String resolveAvailabilityIssue(Product product, int cartQuantity) {
        if (product.isDeleted() || !product.isActive()) {
            return "This product is no longer available";
        }
        if (product.getStockQuantity() <= 0) {
            return "Out of stock";
        }
        if (product.getStockQuantity() < cartQuantity) {
            return "Only " + product.getStockQuantity() + " left in stock";
        }
        return null;
    }
}
