package com.codealpha.ecommerce.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.codealpha.ecommerce.entity.Category;
import com.codealpha.ecommerce.entity.OrderStatus;
import com.codealpha.ecommerce.entity.Product;
import com.codealpha.ecommerce.entity.Role;
import com.codealpha.ecommerce.repository.CategoryRepository;
import com.codealpha.ecommerce.repository.OrderRepository;
import com.codealpha.ecommerce.repository.ProductRepository;
import com.codealpha.ecommerce.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AdminIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private UserRepository userRepository;

    @Test
    void adminSecurityBoundaries_enforce401ForGuestsAnd403ForCustomersAcrossAllAdminEndpoints() throws Exception {
        String customerToken = registerCustomer("Security Customer", "sec.cust@morrow.test");

        List<String> getPaths = List.of(
                "/api/v1/admin/dashboard",
                "/api/v1/admin/categories",
                "/api/v1/admin/products",
                "/api/v1/admin/products/1",
                "/api/v1/admin/inventory",
                "/api/v1/admin/orders",
                "/api/v1/admin/orders/1"
        );

        for (String path : getPaths) {
            mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
            mockMvc.perform(get(path).header("Authorization", "Bearer " + customerToken))
                    .andExpect(status().isForbidden());
        }

        mockMvc.perform(post("/api/v1/admin/categories")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name": "Blocked Category"}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/v1/admin/products/1/stock")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"stockQuantity": 10}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/v1/admin/orders/1/status")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status": "CONFIRMED"}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCategoryCrud_validatesDuplicatesAndPreventsDeletionWhenProductsAssigned() throws Exception {
        String adminToken = loginAdmin();

        // List existing seeded categories
        mockMvc.perform(get("/api/v1/admin/categories")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].slug", hasItem("electronics")));

        // Create category
        MvcResult createRes = mockMvc.perform(post("/api/v1/admin/categories")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Ceramics & Clay",
                                  "description": "Hand-thrown stoneware and pottery"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.slug").value("ceramics-clay"))
                .andReturn();
        long catId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asLong();

        // Duplicate slug rejected with 409
        mockMvc.perform(post("/api/v1/admin/categories")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Stoneware",
                                  "slug": "ceramics-clay"
                                }
                                """))
                .andExpect(status().isConflict());

        // Update category
        mockMvc.perform(put("/api/v1/admin/categories/" + catId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Ceramics & Pottery",
                                  "slug": "ceramics-pottery",
                                  "description": "Updated description"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Ceramics & Pottery"))
                .andExpect(jsonPath("$.slug").value("ceramics-pottery"));

        // Seeded category with products cannot be deleted -> 409 Conflict
        Category electronics = categoryRepository.findBySlug("electronics").orElseThrow();
        mockMvc.perform(delete("/api/v1/admin/categories/" + electronics.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isConflict());

        // Empty category can be deleted -> 204 No Content
        mockMvc.perform(delete("/api/v1/admin/categories/" + catId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());
    }

    @Test
    void adminProductManagement_validatesInputsAndPreservesOrderSnapshotsOnEditAndSoftDelete() throws Exception {
        String adminToken = loginAdmin();
        String customerToken = registerCustomer("Snapshot Buyer", "snapshot@morrow.test");
        Category homeLiving = categoryRepository.findBySlug("home-living").orElseThrow();

        // Invalid price and negative stock -> 400 Bad Request
        mockMvc.perform(post("/api/v1/admin/products")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Bad Product",
                                  "sku": "BAD-001",
                                  "categoryId": %d,
                                  "description": "Invalid pricing",
                                  "price": 0.00,
                                  "stockQuantity": -3,
                                  "active": true
                                }
                                """.formatted(homeLiving.getId())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.validationErrors.price").isNotEmpty())
                .andExpect(jsonPath("$.validationErrors.stockQuantity").isNotEmpty());

        // Missing categoryId -> 404 Not Found
        mockMvc.perform(post("/api/v1/admin/products")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Orphan Item",
                                  "sku": "ORP-001",
                                  "categoryId": 999999,
                                  "description": "No category",
                                  "price": 499.00,
                                  "stockQuantity": 5,
                                  "active": true
                                }
                                """))
                .andExpect(status().isNotFound());

        // Valid create -> 201 Created
        MvcResult prodRes = mockMvc.perform(post("/api/v1/admin/products")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Linen Table Runner",
                                  "sku": "HOM-9101",
                                  "categoryId": %d,
                                  "description": "Handwoven natural oatmeal linen runner.",
                                  "price": 1250.00,
                                  "stockQuantity": 10,
                                  "imageUrl": "https://example.com/runner.jpg",
                                  "active": true
                                }
                                """.formatted(homeLiving.getId())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.sku").value("HOM-9101"))
                .andReturn();
        long productId = objectMapper.readTree(prodRes.getResponse().getContentAsString()).get("id").asLong();

        // Duplicate SKU -> 409 Conflict
        mockMvc.perform(post("/api/v1/admin/products")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Different Runner",
                                  "sku": "hom-9101",
                                  "categoryId": %d,
                                  "description": "Duplicate SKU test",
                                  "price": 999.00,
                                  "stockQuantity": 4,
                                  "active": true
                                }
                                """.formatted(homeLiving.getId())))
                .andExpect(status().isConflict());

        // Customer buys 1 unit at ₹1250.00
        mockMvc.perform(post("/api/v1/cart/items")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productId": %d, "quantity": 1}
                                """.formatted(productId)))
                .andExpect(status().isOk());

        MvcResult orderRes = mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "shippingAddress": {
                                    "recipientName": "Snapshot Buyer",
                                    "phone": "+91-9876543210",
                                    "streetLine1": "12 Church Street",
                                    "city": "Bengaluru",
                                    "state": "Karnataka",
                                    "postalCode": "560001",
                                    "country": "India",
                                    "isDefault": false
                                  },
                                  "saveAddress": false,
                                  "paymentMethod": "SIMULATED_CARD"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long orderId = objectMapper.readTree(orderRes.getResponse().getContentAsString()).get("id").asLong();

        // Admin edits product name & price and toggles availability off
        mockMvc.perform(put("/api/v1/admin/products/" + productId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Linen Table Runner (Revised)",
                                  "sku": "HOM-9101",
                                  "categoryId": %d,
                                  "description": "Updated edition.",
                                  "price": 1800.00,
                                  "stockQuantity": 20,
                                  "active": true
                                }
                                """.formatted(homeLiving.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.price").value(1800.00));

        mockMvc.perform(patch("/api/v1/admin/products/" + productId + "/availability")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"active": false}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));

        // Admin can still view inactive product, public cannot
        mockMvc.perform(get("/api/v1/admin/products/" + productId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));
        mockMvc.perform(get("/api/v1/products/" + productId))
                .andExpect(status().isNotFound());

        // Soft delete product (even though referenced by order_items) -> 204 No Content
        mockMvc.perform(delete("/api/v1/admin/products/" + productId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/admin/products/" + productId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNotFound());

        // Historical order snapshot preserves original name & ₹1250.00 price
        mockMvc.perform(get("/api/v1/orders/" + orderId)
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].productName").value("Linen Table Runner"))
                .andExpect(jsonPath("$.items[0].unitPrice").value(1250.00));
    }

    @Test
    void adminInventory_adjustsStockRejectsNegativeAndPreservesConcurrentCheckoutIntegrity() throws Exception {
        String adminToken = loginAdmin();
        String customerToken = registerCustomer("Inventory Racer", "inv.race@morrow.test");

        Product keyboard = findProductBySku("ELC-1002");
        int originalStock = keyboard.getStockQuantity();

        try {
            // Set stock to 4 cleanly
            mockMvc.perform(put("/api/v1/admin/products/" + keyboard.getId() + "/stock")
                            .header("Authorization", "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"stockQuantity": 4}
                                    """))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.stockQuantity").value(4))
                    .andExpect(jsonPath("$.stockStatus").value("LOW_STOCK"));

            // Negative adjustment resulting in < 0 rejected with 400 Bad Request
            mockMvc.perform(put("/api/v1/admin/products/" + keyboard.getId() + "/stock")
                            .header("Authorization", "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"adjustment": -5}
                                    """))
                    .andExpect(status().isBadRequest());

            // Verify inventory listing reflects low stock
            mockMvc.perform(get("/api/v1/admin/inventory")
                            .header("Authorization", "Bearer " + adminToken)
                            .param("lowStockOnly", "true"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.items.content[*].sku", hasItem("ELC-1002")));

            // Customer adds qty 1 to cart
            mockMvc.perform(post("/api/v1/cart/items")
                            .header("Authorization", "Bearer " + customerToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"productId": %d, "quantity": 1}
                                    """.formatted(keyboard.getId())))
                    .andExpect(status().isOk());

            // Concurrent checkout (-1) and admin stock adjustment (+5) on stock=4 -> exact final stock must be 8
            ExecutorService pool = Executors.newFixedThreadPool(2);
            try {
                CountDownLatch ready = new CountDownLatch(2);
                CountDownLatch start = new CountDownLatch(1);

                Callable<Integer> checkoutTask = () -> {
                    ready.countDown();
                    start.await();
                    return mockMvc.perform(post("/api/v1/orders")
                                    .header("Authorization", "Bearer " + customerToken)
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content("""
                                            {
                                              "shippingAddress": {
                                                "recipientName": "Inventory Racer",
                                                "phone": "+91-9876543210",
                                                "streetLine1": "7 Residency Road",
                                                "city": "Bengaluru",
                                                "state": "Karnataka",
                                                "postalCode": "560025",
                                                "country": "India",
                                                "isDefault": false
                                              },
                                              "saveAddress": false,
                                              "paymentMethod": "CASH_ON_DELIVERY"
                                            }
                                            """))
                            .andReturn().getResponse().getStatus();
                };

                Callable<Integer> adminRestockTask = () -> {
                    ready.countDown();
                    start.await();
                    return mockMvc.perform(put("/api/v1/admin/products/" + keyboard.getId() + "/stock")
                                    .header("Authorization", "Bearer " + adminToken)
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content("""
                                            {"adjustment": 5}
                                            """))
                            .andReturn().getResponse().getStatus();
                };

                Future<Integer> cf = pool.submit(checkoutTask);
                Future<Integer> af = pool.submit(adminRestockTask);
                ready.await();
                start.countDown();

                assertThat(cf.get()).isEqualTo(201);
                assertThat(af.get()).isEqualTo(200);
                assertThat(productRepository.findById(keyboard.getId()).orElseThrow().getStockQuantity())
                        .isEqualTo(8);
            } finally {
                pool.shutdown();
            }
        } finally {
            Product reset = productRepository.findById(keyboard.getId()).orElseThrow();
            reset.setStockQuantity(originalStock);
            productRepository.saveAndFlush(reset);
        }
    }

    @Test
    void adminOrdersAndDashboard_enforceTransitionsProtectStockAndMatchDatabaseMetrics() throws Exception {
        String adminToken = loginAdmin();
        String customerToken = registerCustomer("Order Lifecycle", "lifecycle@morrow.test");

        Product lamp = findProductBySku("HOM-3001"); // ₹1499.00
        int lampStockBefore = lamp.getStockQuantity();

        // Place COD order (qty 1)
        mockMvc.perform(post("/api/v1/cart/items")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productId": %d, "quantity": 1}
                                """.formatted(lamp.getId())))
                .andExpect(status().isOk());

        MvcResult orderRes = mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "shippingAddress": {
                                    "recipientName": "Order Lifecycle",
                                    "phone": "+91-9876543210",
                                    "streetLine1": "100 Feet Road",
                                    "city": "Bengaluru",
                                    "state": "Karnataka",
                                    "postalCode": "560038",
                                    "country": "India",
                                    "isDefault": false
                                  },
                                  "saveAddress": false,
                                  "paymentMethod": "CASH_ON_DELIVERY"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode createdOrder = objectMapper.readTree(orderRes.getResponse().getContentAsString());
        long orderId = createdOrder.get("id").asLong();
        String orderNumber = createdOrder.get("orderNumber").asText();

        // Admin order listing & status filtering
        mockMvc.perform(get("/api/v1/admin/orders")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("status", "PENDING")
                        .param("q", orderNumber))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].customerEmail").value("lifecycle@morrow.test"));

        // Invalid jump PENDING -> SHIPPED rejected with 409
        mockMvc.perform(put("/api/v1/admin/orders/" + orderId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status": "SHIPPED"}
                                """))
                .andExpect(status().isConflict());

        // Forward transitions: PENDING -> CONFIRMED -> PROCESSING -> SHIPPED -> DELIVERED (stock remains -1, COD becomes PAID)
        for (String nextStatus : List.of("CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED")) {
            mockMvc.perform(put("/api/v1/admin/orders/" + orderId + "/status")
                            .header("Authorization", "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"status": "%s"}
                                    """.formatted(nextStatus)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value(nextStatus));
        }

        assertThat(productRepository.findById(lamp.getId()).orElseThrow().getStockQuantity())
                .isEqualTo(lampStockBefore - 1);

        mockMvc.perform(get("/api/v1/admin/orders/" + orderId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paymentStatus").value("PAID"))
                .andExpect(jsonPath("$.allowedNextStatuses", hasSize(0)));

        // Terminal DELIVERED cannot be cancelled or reverted -> 409 Conflict
        mockMvc.perform(put("/api/v1/admin/orders/" + orderId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status": "CANCELLED"}
                                """))
                .andExpect(status().isConflict());

        // Place second order and test concurrent CONFIRMED vs CANCELLED race -> strictly 1 succeeds, 1 gets 409
        mockMvc.perform(post("/api/v1/cart/items")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productId": %d, "quantity": 1}
                                """.formatted(lamp.getId())))
                .andExpect(status().isOk());

        MvcResult secondOrderRes = mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "shippingAddress": {
                                    "recipientName": "Order Lifecycle",
                                    "phone": "+91-9876543210",
                                    "streetLine1": "100 Feet Road",
                                    "city": "Bengaluru",
                                    "state": "Karnataka",
                                    "postalCode": "560038",
                                    "country": "India",
                                    "isDefault": false
                                  },
                                  "saveAddress": false,
                                  "paymentMethod": "SIMULATED_CARD"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long secondOrderId = objectMapper.readTree(secondOrderRes.getResponse().getContentAsString()).get("id").asLong();

        // Advance second order to CONFIRMED, then cancel it -> stock restored once
        mockMvc.perform(put("/api/v1/admin/orders/" + secondOrderId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status": "CONFIRMED"}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/admin/orders/" + secondOrderId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status": "CANCELLED"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"))
                .andExpect(jsonPath("$.paymentStatus").value("REFUNDED"));

        assertThat(productRepository.findById(lamp.getId()).orElseThrow().getStockQuantity())
                .isEqualTo(lampStockBefore - 1);

        // Concurrent admin status update race on a fresh PENDING order: CONFIRMED vs CANCELLED -> strictly 1 wins (200), 1 gets 409
        mockMvc.perform(post("/api/v1/cart/items")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productId": %d, "quantity": 1}
                                """.formatted(lamp.getId())))
                .andExpect(status().isOk());

        MvcResult raceOrderRes = mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "shippingAddress": {
                                    "recipientName": "Order Lifecycle",
                                    "phone": "+91-9876543210",
                                    "streetLine1": "100 Feet Road",
                                    "city": "Bengaluru",
                                    "state": "Karnataka",
                                    "postalCode": "560038",
                                    "country": "India",
                                    "isDefault": false
                                  },
                                  "saveAddress": false,
                                  "paymentMethod": "CASH_ON_DELIVERY"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long raceOrderId = objectMapper.readTree(raceOrderRes.getResponse().getContentAsString()).get("id").asLong();

        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            CountDownLatch ready = new CountDownLatch(2);
            CountDownLatch start = new CountDownLatch(1);
            Callable<Integer> confirmTask = () -> {
                ready.countDown();
                start.await();
                return mockMvc.perform(put("/api/v1/admin/orders/" + raceOrderId + "/status")
                                .header("Authorization", "Bearer " + adminToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        {"status": "CONFIRMED"}
                                        """))
                        .andReturn().getResponse().getStatus();
            };
            Callable<Integer> cancelTask = () -> {
                ready.countDown();
                start.await();
                return mockMvc.perform(put("/api/v1/admin/orders/" + raceOrderId + "/status")
                                .header("Authorization", "Bearer " + adminToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        {"status": "CANCELLED"}
                                        """))
                        .andReturn().getResponse().getStatus();
            };
            Future<Integer> confirmStatusFuture = pool.submit(confirmTask);
            Future<Integer> cancelStatusFuture = pool.submit(cancelTask);
            ready.await();
            start.countDown();
            int confirmStatus = confirmStatusFuture.get();
            int cancelStatus = cancelStatusFuture.get();
            // On a PENDING order: if CANCELLED acquires the row lock first, CONFIRMED fails with 409 ([409, 200]);
            // if CONFIRMED acquires first, CONFIRMED -> CANCELLED is also valid sequentially ([200, 200]).
            assertThat(cancelStatus).isEqualTo(200);
            assertThat(confirmStatus).isIn(200, 409);
            assertThat(orderRepository.findById(raceOrderId).orElseThrow().getStatus())
                    .isEqualTo(OrderStatus.CANCELLED);
            // Stock must be restored exactly once regardless of lock acquisition order
            assertThat(productRepository.findById(lamp.getId()).orElseThrow().getStockQuantity())
                    .isEqualTo(lampStockBefore - 1);

            // Strictly mutually exclusive concurrent race on a PROCESSING order: SHIPPED vs CANCELLED -> always [200, 409]
            mockMvc.perform(post("/api/v1/cart/items")
                            .header("Authorization", "Bearer " + customerToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"productId": %d, "quantity": 1}
                                    """.formatted(lamp.getId())))
                    .andExpect(status().isOk());

            MvcResult exclusiveOrderRes = mockMvc.perform(post("/api/v1/orders")
                            .header("Authorization", "Bearer " + customerToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "shippingAddress": {
                                        "recipientName": "Exclusive Race",
                                        "phone": "+91-9876543210",
                                        "streetLine1": "100 Feet Road",
                                        "city": "Bengaluru",
                                        "state": "Karnataka",
                                        "postalCode": "560038",
                                        "country": "India",
                                        "isDefault": false
                                      },
                                      "saveAddress": false,
                                      "paymentMethod": "CASH_ON_DELIVERY"
                                    }
                                    """))
                    .andExpect(status().isCreated())
                    .andReturn();
            long exclusiveOrderId = objectMapper.readTree(exclusiveOrderRes.getResponse().getContentAsString())
                    .get("id").asLong();

            mockMvc.perform(put("/api/v1/admin/orders/" + exclusiveOrderId + "/status")
                            .header("Authorization", "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"status": "CONFIRMED"}
                                    """))
                    .andExpect(status().isOk());
            mockMvc.perform(put("/api/v1/admin/orders/" + exclusiveOrderId + "/status")
                            .header("Authorization", "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"status": "PROCESSING"}
                                    """))
                    .andExpect(status().isOk());

            CountDownLatch exclusiveReady = new CountDownLatch(2);
            CountDownLatch exclusiveStart = new CountDownLatch(1);
            Callable<Integer> shipTask = () -> {
                exclusiveReady.countDown();
                exclusiveStart.await();
                return mockMvc.perform(put("/api/v1/admin/orders/" + exclusiveOrderId + "/status")
                                .header("Authorization", "Bearer " + adminToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        {"status": "SHIPPED"}
                                        """))
                        .andReturn().getResponse().getStatus();
            };
            Callable<Integer> exclusiveCancelTask = () -> {
                exclusiveReady.countDown();
                exclusiveStart.await();
                return mockMvc.perform(put("/api/v1/admin/orders/" + exclusiveOrderId + "/status")
                                .header("Authorization", "Bearer " + adminToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        {"status": "CANCELLED"}
                                        """))
                        .andReturn().getResponse().getStatus();
            };
            Future<Integer> shipStatus = pool.submit(shipTask);
            Future<Integer> excCancelStatus = pool.submit(exclusiveCancelTask);
            exclusiveReady.await();
            exclusiveStart.countDown();

            assertThat(List.of(shipStatus.get(), excCancelStatus.get())).containsExactlyInAnyOrder(200, 409);
            OrderStatus winnerStatus = orderRepository.findById(exclusiveOrderId).orElseThrow().getStatus();
            assertThat(winnerStatus).isIn(OrderStatus.SHIPPED, OrderStatus.CANCELLED);
            int expectedStockAfterExclusive = winnerStatus == OrderStatus.CANCELLED
                    ? lampStockBefore - 1
                    : lampStockBefore - 2;
            assertThat(productRepository.findById(lamp.getId()).orElseThrow().getStockQuantity())
                    .isEqualTo(expectedStockAfterExclusive);
        } finally {
            pool.shutdown();
        }

        // Verify dashboard metrics match actual database records
        long expectedTotalProducts = productRepository.countByDeletedFalse();
        long expectedActiveProducts = productRepository.countByDeletedFalseAndActiveTrue();
        long expectedOutOfStock = productRepository.countByDeletedFalseAndStockQuantity(0);
        long expectedLowStock = productRepository.countByDeletedFalseAndStockQuantityBetween(1, 5);
        long expectedCustomers = userRepository.countByRole(Role.CUSTOMER);
        long expectedTotalOrders = orderRepository.count();
        long expectedAwaiting = orderRepository.countByStatusIn(List.of(OrderStatus.PENDING, OrderStatus.CONFIRMED));
        BigDecimal expectedRevenue = orderRepository.sumRevenueExcludingCancelled();

        mockMvc.perform(get("/api/v1/admin/dashboard")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalProducts").value(expectedTotalProducts))
                .andExpect(jsonPath("$.activeProducts").value(expectedActiveProducts))
                .andExpect(jsonPath("$.outOfStockProducts").value(expectedOutOfStock))
                .andExpect(jsonPath("$.lowStockProducts").value(expectedLowStock))
                .andExpect(jsonPath("$.lowStockThreshold").value(5))
                .andExpect(jsonPath("$.totalCustomers").value(expectedCustomers))
                .andExpect(jsonPath("$.totalOrders").value(expectedTotalOrders))
                .andExpect(jsonPath("$.ordersAwaitingProcessing").value(expectedAwaiting))
                .andExpect(jsonPath("$.totalRevenue").value(expectedRevenue.doubleValue()));
    }

    private String loginAdmin() throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "admin@test.local",
                                  "password": "AdminTest@123"
                                }
                                """))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private String registerCustomer(String fullName, String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "%s",
                                  "email": "%s",
                                  "password": "Password123"
                                }
                                """.formatted(fullName, email)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private Product findProductBySku(String sku) {
        return productRepository.findAll().stream()
                .filter(p -> p.getSku().equals(sku))
                .findFirst()
                .orElseThrow();
    }
}
