package com.codealpha.ecommerce.service;

import com.codealpha.ecommerce.dto.request.AddressRequest;
import com.codealpha.ecommerce.dto.request.CheckoutRequest;
import com.codealpha.ecommerce.dto.response.OrderResponse;
import com.codealpha.ecommerce.dto.response.PagedResponse;
import com.codealpha.ecommerce.entity.Address;
import com.codealpha.ecommerce.entity.CartItem;
import com.codealpha.ecommerce.entity.Order;
import com.codealpha.ecommerce.entity.OrderItem;
import com.codealpha.ecommerce.entity.OrderStatus;
import com.codealpha.ecommerce.entity.PaymentMethod;
import com.codealpha.ecommerce.entity.PaymentStatus;
import com.codealpha.ecommerce.entity.Product;
import com.codealpha.ecommerce.entity.User;
import com.codealpha.ecommerce.exception.ConflictException;
import com.codealpha.ecommerce.exception.InsufficientStockException;
import com.codealpha.ecommerce.exception.InvalidOperationException;
import com.codealpha.ecommerce.exception.ResourceNotFoundException;
import com.codealpha.ecommerce.exception.UnauthorizedAccessException;
import com.codealpha.ecommerce.repository.CartItemRepository;
import com.codealpha.ecommerce.repository.OrderRepository;
import com.codealpha.ecommerce.repository.ProductRepository;
import com.codealpha.ecommerce.repository.UserRepository;
import com.codealpha.ecommerce.util.OrderNumberGenerator;
import com.codealpha.ecommerce.util.ShippingCalculator;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Handles transactional customer checkout, pessimistic inventory deduction,
 * order history retrieval, and pending-order cancellation.
 */
@Service
public class OrderService {

    private static final int MAX_PAGE_SIZE = 50;

    private final OrderRepository orderRepository;
    private final CartItemRepository cartItemRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final AddressService addressService;
    private final ShippingCalculator shippingCalculator;
    private final OrderNumberGenerator orderNumberGenerator;

    public OrderService(
            OrderRepository orderRepository,
            CartItemRepository cartItemRepository,
            ProductRepository productRepository,
            UserRepository userRepository,
            AddressService addressService,
            ShippingCalculator shippingCalculator,
            OrderNumberGenerator orderNumberGenerator) {
        this.orderRepository = orderRepository;
        this.cartItemRepository = cartItemRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.addressService = addressService;
        this.shippingCalculator = shippingCalculator;
        this.orderNumberGenerator = orderNumberGenerator;
    }

    @Transactional
    public OrderResponse placeOrder(Long userId, CheckoutRequest request) {
        // Serialize concurrent checkouts for the same customer so double-clicks cannot duplicate orders.
        User customer = userRepository.findByIdForUpdate(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        // Read cart lines without JOIN FETCH ci.product so Product entities are only loaded after acquiring FOR UPDATE locks.
        List<CartItem> cartItems = cartItemRepository.findAllByUserIdOrderByCreatedAtAscIdAsc(userId);
        if (cartItems.isEmpty()) {
            throw new InvalidOperationException("Cannot place order with an empty cart");
        }

        ResolvedShipping resolvedShipping = resolveShippingAddress(userId, request);

        // Lock target products in deterministic ascending ID order to prevent deadlocks and overselling.
        List<Long> sortedProductIds = cartItems.stream()
                .map(item -> item.getProduct().getId())
                .distinct()
                .sorted()
                .toList();

        Map<Long, Product> lockedProducts = productRepository
                .findAllByIdInOrderByIdAscWithLock(sortedProductIds)
                .stream()
                .collect(Collectors.toMap(Product::getId, Function.identity()));

        Order order = new Order();
        order.setOrderNumber(orderNumberGenerator.generate());
        order.setUser(customer);
        order.setAddress(resolvedShipping.savedAddress());
        order.setStatus(OrderStatus.PENDING);
        order.setPaymentMethod(request.paymentMethod());
        order.setPaymentStatus(
                request.paymentMethod() == PaymentMethod.SIMULATED_CARD
                        ? PaymentStatus.PAID
                        : PaymentStatus.PENDING
        );
        order.setNotes(StringUtils.hasText(request.notes()) ? request.notes().trim() : null);
        applyShippingSnapshot(order, resolvedShipping);

        BigDecimal subtotal = BigDecimal.ZERO;

        for (CartItem cartItem : cartItems) {
            Product product = lockedProducts.get(cartItem.getProduct().getId());
            if (product == null || product.isDeleted() || !product.isActive()) {
                throw new InsufficientStockException(
                        "Product is no longer available"
                );
            }
            int requestedQty = cartItem.getQuantity();
            if (product.getStockQuantity() < requestedQty) {
                throw new InsufficientStockException(
                        "Insufficient stock for '" + product.getName() + "'. Available: "
                                + product.getStockQuantity() + ", requested: " + requestedQty
                );
            }

            int updatedRows = productRepository.decrementStockIfAvailable(product.getId(), requestedQty);
            if (updatedRows == 0) {
                throw new InsufficientStockException(
                        "Insufficient stock for '" + product.getName() + "'"
                );
            }

            BigDecimal unitPrice = shippingCalculator.scale(product.getPrice());
            BigDecimal lineTotal = shippingCalculator.scale(
                    unitPrice.multiply(BigDecimal.valueOf(requestedQty))
            );
            subtotal = subtotal.add(lineTotal);

            OrderItem orderItem = new OrderItem();
            orderItem.setProduct(product);
            orderItem.setProductName(product.getName());
            orderItem.setProductSku(product.getSku());
            orderItem.setUnitPrice(unitPrice);
            orderItem.setQuantity(requestedQty);
            orderItem.setLineTotal(lineTotal);
            order.addItem(orderItem);
        }

        BigDecimal scaledSubtotal = shippingCalculator.scale(subtotal);
        BigDecimal shippingAmount = shippingCalculator.calculateShipping(scaledSubtotal);
        BigDecimal totalAmount = shippingCalculator.scale(scaledSubtotal.add(shippingAmount));

        order.setSubtotalAmount(scaledSubtotal);
        order.setShippingAmount(shippingAmount);
        order.setTotalAmount(totalAmount);

        Order savedOrder = orderRepository.saveAndFlush(order);
        cartItemRepository.deleteAllByUserId(userId);

        return OrderResponse.from(savedOrder);
    }

    @Transactional(readOnly = true)
    public PagedResponse<OrderResponse> getCustomerOrders(Long userId, int page, int size) {
        if (page < 0) {
            throw new InvalidOperationException("Page index must be 0 or greater");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new InvalidOperationException("Page size must be between 1 and " + MAX_PAGE_SIZE);
        }

        PageRequest pageable = PageRequest.of(page, size);
        Page<Order> orderPage = orderRepository.findAllByUserIdOrderByCreatedAtDescIdDesc(userId, pageable);

        if (orderPage.isEmpty()) {
            return PagedResponse.from(orderPage.map(OrderResponse::from));
        }

        List<Long> orderIds = orderPage.getContent().stream().map(Order::getId).toList();
        Map<Long, Order> hydratedById = orderRepository.findAllWithItemsByIdIn(orderIds)
                .stream()
                .collect(Collectors.toMap(Order::getId, Function.identity()));

        List<OrderResponse> content = orderIds.stream()
                .map(id -> OrderResponse.from(hydratedById.get(id)))
                .toList();

        return PagedResponse.from(new PageImpl<>(content, pageable, orderPage.getTotalElements()));
    }

    @Transactional(readOnly = true)
    public OrderResponse getCustomerOrderDetails(Long userId, Long orderId) {
        Order order = loadOwnedOrder(userId, orderId);
        return OrderResponse.from(order);
    }

    @Transactional
    public OrderResponse cancelPendingOrder(Long userId, Long orderId) {
        // Lock the order row so concurrent cancellation calls cannot restore stock twice.
        Order order = orderRepository.findByIdWithUserForUpdate(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));
        if (!order.getUser().getId().equals(userId)) {
            throw new UnauthorizedAccessException("You do not have permission to access this order");
        }
        if (order.getStatus() != OrderStatus.PENDING) {
            throw new ConflictException("Only PENDING orders can be cancelled");
        }

        restoreOrderStock(order);

        order.setStatus(OrderStatus.CANCELLED);
        if (order.getPaymentStatus() == PaymentStatus.PAID) {
            order.setPaymentStatus(PaymentStatus.REFUNDED);
        }

        return OrderResponse.from(orderRepository.save(order));
    }

    /**
     * Locks order-referenced products in ascending ID order and restores ordered quantities.
     * Must be called within an active transaction holding a lock on the order row.
     */
    void restoreOrderStock(Order order) {
        List<Long> sortedProductIds = order.getItems().stream()
                .map(item -> item.getProduct().getId())
                .distinct()
                .sorted()
                .toList();

        Map<Long, Product> lockedProducts = productRepository
                .findAllByIdInOrderByIdAscWithLock(sortedProductIds)
                .stream()
                .collect(Collectors.toMap(Product::getId, Function.identity()));

        for (OrderItem item : order.getItems()) {
            Product product = lockedProducts.get(item.getProduct().getId());
            if (product != null) {
                product.setStockQuantity(product.getStockQuantity() + item.getQuantity());
            }
        }
    }

    private Order loadOwnedOrder(Long userId, Long orderId) {
        Order order = orderRepository.findWithUserAndItemsById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));
        if (!order.getUser().getId().equals(userId)) {
            throw new UnauthorizedAccessException("You do not have permission to access this order");
        }
        return order;
    }

    private ResolvedShipping resolveShippingAddress(Long userId, CheckoutRequest request) {
        if (request.addressId() != null && request.shippingAddress() != null) {
            throw new InvalidOperationException("Provide either addressId or shippingAddress, not both");
        }
        if (request.addressId() != null) {
            Address address = addressService.getOwnedAddress(userId, request.addressId());
            return new ResolvedShipping(
                    address,
                    address.getRecipientName(),
                    address.getPhone(),
                    address.getStreetLine1(),
                    address.getStreetLine2(),
                    address.getCity(),
                    address.getState(),
                    address.getPostalCode(),
                    address.getCountry()
            );
        }

        AddressRequest inline = request.shippingAddress();
        if (inline == null) {
            throw new InvalidOperationException("Either addressId or shippingAddress must be provided");
        }

        Address saved = request.saveAddress()
                ? addressService.createAddressEntity(userId, inline)
                : null;

        return new ResolvedShipping(
                saved,
                inline.recipientName().trim(),
                inline.phone().trim(),
                inline.streetLine1().trim(),
                StringUtils.hasText(inline.streetLine2()) ? inline.streetLine2().trim() : null,
                inline.city().trim(),
                inline.state().trim(),
                inline.postalCode().trim(),
                inline.country().trim()
        );
    }

    private void applyShippingSnapshot(Order order, ResolvedShipping resolved) {
        order.setShippingRecipientName(resolved.recipientName());
        order.setShippingPhone(resolved.phone());
        order.setShippingStreetLine1(resolved.streetLine1());
        order.setShippingStreetLine2(resolved.streetLine2());
        order.setShippingCity(resolved.city());
        order.setShippingState(resolved.state());
        order.setShippingPostalCode(resolved.postalCode());
        order.setShippingCountry(resolved.country());
    }

    private record ResolvedShipping(
            Address savedAddress,
            String recipientName,
            String phone,
            String streetLine1,
            String streetLine2,
            String city,
            String state,
            String postalCode,
            String country
    ) {
    }
}
