package com.codealpha.ecommerce.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.codealpha.ecommerce.entity.Product;
import com.codealpha.ecommerce.repository.AddressRepository;
import com.codealpha.ecommerce.repository.CartItemRepository;
import com.codealpha.ecommerce.repository.OrderRepository;
import com.codealpha.ecommerce.repository.ProductRepository;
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
class CommerceFlowIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CartItemRepository cartItemRepository;

    @Autowired
    private AddressRepository addressRepository;

    @Autowired
    private OrderRepository orderRepository;

    @Test
    void cartOwnershipAndQuantityManagement_worksAsSpecified() throws Exception {
        String customerAToken = registerCustomer("Customer One", "cust1@morrow.test");
        String customerBToken = registerCustomer("Customer Two", "cust2@morrow.test");

        Product tshirt = findProductBySku("APP-2001"); // ₹699.00, stock 60

        // Unauthenticated cart access rejected
        mockMvc.perform(get("/api/v1/cart"))
                .andExpect(status().isUnauthorized());

        // Add item (qty 1 -> ₹699 + ₹49 shipping = ₹748)
        MvcResult addResult = mockMvc.perform(post("/api/v1/cart/items")
                        .header("Authorization", "Bearer " + customerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productId": %d, "quantity": 1}
                                """.formatted(tshirt.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.subtotalAmount").value(699.00))
                .andExpect(jsonPath("$.estimatedShippingAmount").value(49.00))
                .andExpect(jsonPath("$.estimatedTotalAmount").value(748.00))
                .andReturn();

        long cartItemId = objectMapper.readTree(addResult.getResponse().getContentAsString())
                .get("items").get(0).get("id").asLong();

        // Adding same product again increments quantity instead of duplicating row (qty 2 -> ₹1398, free shipping)
        mockMvc.perform(post("/api/v1/cart/items")
                        .header("Authorization", "Bearer " + customerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productId": %d, "quantity": 1}
                                """.formatted(tshirt.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].quantity").value(2))
                .andExpect(jsonPath("$.subtotalAmount").value(1398.00))
                .andExpect(jsonPath("$.estimatedShippingAmount").value(0.00))
                .andExpect(jsonPath("$.estimatedTotalAmount").value(1398.00));

        // Exceeding available stock -> 409 Conflict
        mockMvc.perform(put("/api/v1/cart/items/" + cartItemId)
                        .header("Authorization", "Bearer " + customerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"quantity": 99}
                                """))
                .andExpect(status().isConflict());

        // Customer B cannot update or delete Customer A's cart item -> 403 Forbidden
        mockMvc.perform(put("/api/v1/cart/items/" + cartItemId)
                        .header("Authorization", "Bearer " + customerBToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"quantity": 1}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/v1/cart/items/" + cartItemId)
                        .header("Authorization", "Bearer " + customerBToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void addressOwnershipAndSingleDefaultInvariant_worksAsSpecified() throws Exception {
        String customerAToken = registerCustomer("Rohan Verma", "rohan@morrow.test");
        String customerBToken = registerCustomer("Meera Iyer", "meera@morrow.test");

        // Create first default address
        MvcResult firstRes = mockMvc.perform(post("/api/v1/addresses")
                        .header("Authorization", "Bearer " + customerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(addressJson("Rohan Verma", "42 MG Road", true)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.isDefault").value(true))
                .andReturn();
        long firstAddressId = objectMapper.readTree(firstRes.getResponse().getContentAsString()).get("id").asLong();

        // Create second default address -> must clear first address default flag
        MvcResult secondRes = mockMvc.perform(post("/api/v1/addresses")
                        .header("Authorization", "Bearer " + customerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(addressJson("Rohan Office", "14 Residency Road", true)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.isDefault").value(true))
                .andReturn();
        long secondAddressId = objectMapper.readTree(secondRes.getResponse().getContentAsString()).get("id").asLong();

        // List addresses: only one default
        MvcResult listRes = mockMvc.perform(get("/api/v1/addresses")
                        .header("Authorization", "Bearer " + customerAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andReturn();

        JsonNode addresses = objectMapper.readTree(listRes.getResponse().getContentAsString());
        long defaultCount = 0;
        for (JsonNode addr : addresses) {
            if (addr.get("isDefault").asBoolean()) {
                defaultCount++;
                assertThat(addr.get("id").asLong()).isEqualTo(secondAddressId);
            }
        }
        assertThat(defaultCount).isEqualTo(1);

        // Customer B cannot update or delete Customer A's address
        mockMvc.perform(put("/api/v1/addresses/" + firstAddressId)
                        .header("Authorization", "Bearer " + customerBToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(addressJson("Intruder", "10 Fake St", false)))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/v1/addresses/" + firstAddressId)
                        .header("Authorization", "Bearer " + customerBToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void checkoutSuccessOrderHistorySnapshotAndOrderOwnership_worksAtomically() throws Exception {
        String customerAToken = registerCustomer("Kavya Rao", "kavya@morrow.test");
        String customerBToken = registerCustomer("Vikram Singh", "vikram@morrow.test");

        Product bottle = findProductBySku("HOM-3002"); // ₹799.00
        int initialStock = bottle.getStockQuantity();

        // Create saved address for Customer A
        MvcResult addrRes = mockMvc.perform(post("/api/v1/addresses")
                        .header("Authorization", "Bearer " + customerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(addressJson("Kavya Rao", "88 Lavelle Road", true)))
                .andExpect(status().isCreated())
                .andReturn();
        long addressId = objectMapper.readTree(addrRes.getResponse().getContentAsString()).get("id").asLong();

        // Add 1 bottle (₹799 -> ₹49 shipping -> ₹848 total)
        mockMvc.perform(post("/api/v1/cart/items")
                        .header("Authorization", "Bearer " + customerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productId": %d, "quantity": 1}
                                """.formatted(bottle.getId())))
                .andExpect(status().isOk());

        // Checkout with saved address & SIMULATED_CARD
        MvcResult orderRes = mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", "Bearer " + customerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "addressId": %d,
                                  "paymentMethod": "SIMULATED_CARD",
                                  "notes": "Call on arrival"
                                }
                                """.formatted(addressId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.orderNumber").isNotEmpty())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.paymentStatus").value("PAID"))
                .andExpect(jsonPath("$.subtotalAmount").value(799.00))
                .andExpect(jsonPath("$.shippingAmount").value(49.00))
                .andExpect(jsonPath("$.totalAmount").value(848.00))
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].productName").value(bottle.getName()))
                .andExpect(jsonPath("$.items[0].unitPrice").value(799.00))
                .andReturn();

        long orderId = objectMapper.readTree(orderRes.getResponse().getContentAsString()).get("id").asLong();

        // Stock decremented and cart cleared
        Product updatedBottle = productRepository.findById(bottle.getId()).orElseThrow();
        assertThat(updatedBottle.getStockQuantity()).isEqualTo(initialStock - 1);

        mockMvc.perform(get("/api/v1/cart")
                        .header("Authorization", "Bearer " + customerAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(0)));

        // Delete saved address and verify order snapshot remains intact
        mockMvc.perform(delete("/api/v1/addresses/" + addressId)
                        .header("Authorization", "Bearer " + customerAToken))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/orders/" + orderId)
                        .header("Authorization", "Bearer " + customerAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.shippingAddress.streetLine1").value("88 Lavelle Road"));

        // Customer B cannot view Customer A's order or see it in their history
        mockMvc.perform(get("/api/v1/orders/" + orderId)
                        .header("Authorization", "Bearer " + customerBToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/orders")
                        .header("Authorization", "Bearer " + customerBToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(0)));

        // Customer A cancels own PENDING order -> stock restored, payment REFUNDED; second cancel -> 409 Conflict
        mockMvc.perform(post("/api/v1/orders/" + orderId + "/cancel")
                        .header("Authorization", "Bearer " + customerAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"))
                .andExpect(jsonPath("$.paymentStatus").value("REFUNDED"));

        assertThat(productRepository.findById(bottle.getId()).orElseThrow().getStockQuantity())
                .isEqualTo(initialStock);

        mockMvc.perform(post("/api/v1/orders/" + orderId + "/cancel")
                        .header("Authorization", "Bearer " + customerAToken))
                .andExpect(status().isConflict());
    }

    @Test
    void failedCheckoutDueToInsufficientStockOrInvalidAddress_rollsBackCleanly() throws Exception {
        String customerAToken = registerCustomer("Dev Patel", "dev@morrow.test");
        String customerBToken = registerCustomer("Neha Kapoor", "neha@morrow.test");

        Product lamp = findProductBySku("HOM-3001"); // stock 30
        Product book = findProductBySku("BOK-4001"); // stock 35

        // Customer B creates an address
        MvcResult addrBRes = mockMvc.perform(post("/api/v1/addresses")
                        .header("Authorization", "Bearer " + customerBToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(addressJson("Neha Kapoor", "9 Park Street", true)))
                .andExpect(status().isCreated())
                .andReturn();
        long customerBAddressId = objectMapper.readTree(addrBRes.getResponse().getContentAsString()).get("id").asLong();

        // Customer A adds lamp (qty 2) and book (qty 3)
        mockMvc.perform(post("/api/v1/cart/items")
                        .header("Authorization", "Bearer " + customerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productId": %d, "quantity": 2}
                                """.formatted(lamp.getId())))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/cart/items")
                        .header("Authorization", "Bearer " + customerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productId": %d, "quantity": 3}
                                """.formatted(book.getId())))
                .andExpect(status().isOk());

        long ordersBefore = orderRepository.count();
        long addressesBefore = addressRepository.count();

        // 1. Invalid address belonging to another user -> 403 Forbidden, nothing modified
        mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", "Bearer " + customerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "addressId": %d,
                                  "paymentMethod": "CASH_ON_DELIVERY"
                                }
                                """.formatted(customerBAddressId)))
                .andExpect(status().isForbidden());

        // 2. Simulate stock dropping on book below cart quantity (3 -> 1 remaining)
        int lampStockBeforeFail = lamp.getStockQuantity();
        book.setStockQuantity(1);
        productRepository.saveAndFlush(book);

        // Checkout with inline address + saveAddress=true must fail with 409 AND roll back saveAddress + lamp deduction!
        mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", "Bearer " + customerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "shippingAddress": %s,
                                  "saveAddress": true,
                                  "paymentMethod": "CASH_ON_DELIVERY"
                                }
                                """.formatted(addressJson("Dev Patel", "22 Brigade Road", true))))
                .andExpect(status().isConflict());

        // Verify complete rollback: no new order, no saved address leaked, lamp stock untouched, cart preserved
        assertThat(orderRepository.count()).isEqualTo(ordersBefore);
        assertThat(addressRepository.count()).isEqualTo(addressesBefore);
        assertThat(productRepository.findById(lamp.getId()).orElseThrow().getStockQuantity())
                .isEqualTo(lampStockBeforeFail);
        assertThat(cartItemRepository.findAllByUserIdWithProductOrderByCreatedAtAsc(
                productRepository.findById(lamp.getId()).isPresent() ? findUserIdByCartOrCheck(customerAToken) : -1L
        )).hasSize(2);

        // 3. Non-existent addressId -> 404 Not Found, and missing both addressId & shippingAddress -> 400 Bad Request
        mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", "Bearer " + customerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "addressId": 999999,
                                  "paymentMethod": "CASH_ON_DELIVERY"
                                }
                                """))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", "Bearer " + customerAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "paymentMethod": "CASH_ON_DELIVERY"
                                }
                                """))
                .andExpect(status().isBadRequest());

        assertThat(orderRepository.count()).isEqualTo(ordersBefore);
    }

    @Test
    void freeShippingAt999AndAbove_andConcurrentCheckoutAndCancel_preventOversellingAndDoubleRestore() throws Exception {
        String buyer1Token = registerCustomer("Buyer One", "buyer1@morrow.test");
        String buyer2Token = registerCustomer("Buyer Two", "buyer2@morrow.test");

        Product headphones = findProductBySku("ELC-1001"); // ₹2499.00 (>= ₹999 free shipping)
        headphones.setStockQuantity(1);
        productRepository.saveAndFlush(headphones);

        // Both buyers add the last 1 unit to their carts
        mockMvc.perform(post("/api/v1/cart/items")
                        .header("Authorization", "Bearer " + buyer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productId": %d, "quantity": 1}
                                """.formatted(headphones.getId())))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/cart/items")
                        .header("Authorization", "Bearer " + buyer2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productId": %d, "quantity": 1}
                                """.formatted(headphones.getId())))
                .andExpect(status().isOk());

        // Concurrent checkout race for last 1 unit: strictly 1 succeeds (201, ₹0 shipping), 1 fails (409)
        String checkoutBody = """
                {
                  "shippingAddress": %s,
                  "saveAddress": false,
                  "paymentMethod": "CASH_ON_DELIVERY"
                }
                """.formatted(addressJson("Race Buyer", "10 Residency Road", false));

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);

        Callable<MvcResult> task1 = () -> {
            ready.countDown();
            start.await();
            return mockMvc.perform(post("/api/v1/orders")
                            .header("Authorization", "Bearer " + buyer1Token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(checkoutBody))
                    .andReturn();
        };
        Callable<MvcResult> task2 = () -> {
            ready.countDown();
            start.await();
            return mockMvc.perform(post("/api/v1/orders")
                            .header("Authorization", "Bearer " + buyer2Token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(checkoutBody))
                    .andReturn();
        };

        Future<MvcResult> f1 = pool.submit(task1);
        Future<MvcResult> f2 = pool.submit(task2);
        ready.await();
        start.countDown();

        MvcResult r1 = f1.get();
        MvcResult r2 = f2.get();
        List<Integer> statuses = List.of(r1.getResponse().getStatus(), r2.getResponse().getStatus());
        assertThat(statuses).containsExactlyInAnyOrder(201, 409);

        MvcResult winningResult = r1.getResponse().getStatus() == 201 ? r1 : r2;
        String winnerToken = r1.getResponse().getStatus() == 201 ? buyer1Token : buyer2Token;
        JsonNode winningOrder = objectMapper.readTree(winningResult.getResponse().getContentAsString());
        long winningOrderId = winningOrder.get("id").asLong();

        // Free shipping at >= ₹999 verified
        assertThat(new BigDecimal(winningOrder.get("subtotalAmount").asText())).isEqualByComparingTo("2499.00");
        assertThat(new BigDecimal(winningOrder.get("shippingAmount").asText())).isEqualByComparingTo("0.00");
        assertThat(new BigDecimal(winningOrder.get("totalAmount").asText())).isEqualByComparingTo("2499.00");
        assertThat(productRepository.findById(headphones.getId()).orElseThrow().getStockQuantity()).isEqualTo(0);

        // Concurrent cancel race on the winning PENDING order: strictly 1 succeeds (200), 1 fails (409), stock == 1 (never 2!)
        CountDownLatch cancelReady = new CountDownLatch(2);
        CountDownLatch cancelStart = new CountDownLatch(1);
        Callable<Integer> cancelTask = () -> {
            cancelReady.countDown();
            cancelStart.await();
            return mockMvc.perform(post("/api/v1/orders/" + winningOrderId + "/cancel")
                            .header("Authorization", "Bearer " + winnerToken))
                    .andReturn()
                    .getResponse()
                    .getStatus();
        };
        Future<Integer> cf1 = pool.submit(cancelTask);
        Future<Integer> cf2 = pool.submit(cancelTask);
        cancelReady.await();
        cancelStart.countDown();

        assertThat(List.of(cf1.get(), cf2.get())).containsExactlyInAnyOrder(200, 409);
        assertThat(productRepository.findById(headphones.getId()).orElseThrow().getStockQuantity()).isEqualTo(1);
        pool.shutdown();
    }

    @Test
    void simultaneousSameProductAddToEmptyCart_mergesWithoutDuplicateKeyErrorAndRespectsStock() throws Exception {
        String token = registerCustomer("Cart Racer", "cartracer@morrow.test");
        Product keyboard = findProductBySku("ELC-1002"); // stock 18

        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            CountDownLatch ready = new CountDownLatch(2);
            CountDownLatch start = new CountDownLatch(1);

            Callable<Integer> add2 = () -> {
                ready.countDown();
                start.await();
                return mockMvc.perform(post("/api/v1/cart/items")
                                .header("Authorization", "Bearer " + token)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        {"productId": %d, "quantity": 2}
                                        """.formatted(keyboard.getId())))
                        .andReturn().getResponse().getStatus();
            };

            Callable<Integer> add3 = () -> {
                ready.countDown();
                start.await();
                return mockMvc.perform(post("/api/v1/cart/items")
                                .header("Authorization", "Bearer " + token)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        {"productId": %d, "quantity": 3}
                                        """.formatted(keyboard.getId())))
                        .andReturn().getResponse().getStatus();
            };

            Future<Integer> f1 = pool.submit(add2);
            Future<Integer> f2 = pool.submit(add3);
            ready.await();
            start.countDown();

            assertThat(List.of(f1.get(), f2.get())).containsExactly(200, 200);

            mockMvc.perform(get("/api/v1/cart")
                            .header("Authorization", "Bearer " + token))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.items", hasSize(1)))
                    .andExpect(jsonPath("$.items[0].quantity").value(5))
                    .andExpect(jsonPath("$.totalItems").value(5));

            // Now test simultaneous add where combined quantity exceeds stock (stock=3, two concurrent qty=2 adds)
            String token2 = registerCustomer("Cart Limit", "cartlimit@morrow.test");
            Product limitedLamp = findProductBySku("HOM-3001");
            int originalLampStock = limitedLamp.getStockQuantity();
            limitedLamp.setStockQuantity(3);
            productRepository.saveAndFlush(limitedLamp);
            try {
                CountDownLatch ready2 = new CountDownLatch(2);
                CountDownLatch start2 = new CountDownLatch(1);

                Callable<Integer> addTwo = () -> {
                    ready2.countDown();
                    start2.await();
                    return mockMvc.perform(post("/api/v1/cart/items")
                                    .header("Authorization", "Bearer " + token2)
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content("""
                                            {"productId": %d, "quantity": 2}
                                            """.formatted(limitedLamp.getId())))
                            .andReturn().getResponse().getStatus();
                };

                Future<Integer> lf1 = pool.submit(addTwo);
                Future<Integer> lf2 = pool.submit(addTwo);
                ready2.await();
                start2.countDown();

                assertThat(List.of(lf1.get(), lf2.get())).containsExactlyInAnyOrder(200, 409);

                mockMvc.perform(get("/api/v1/cart")
                                .header("Authorization", "Bearer " + token2))
                        .andExpect(status().isOk())
                        .andExpect(jsonPath("$.items", hasSize(1)))
                        .andExpect(jsonPath("$.items[0].quantity").value(2));
            } finally {
                limitedLamp.setStockQuantity(originalLampStock);
                productRepository.saveAndFlush(limitedLamp);
            }
        } finally {
            pool.shutdown();
        }
    }

    @Test
    void sameCustomerConcurrentCheckout_createsSingleOrderAndRejectsSecondWithEmptyCart() throws Exception {
        String token = registerCustomer("Double Clicker", "doubleclick@morrow.test");
        Product tshirt = findProductBySku("APP-2001");
        int stockBefore = tshirt.getStockQuantity();

        mockMvc.perform(post("/api/v1/cart/items")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productId": %d, "quantity": 2}
                                """.formatted(tshirt.getId())))
                .andExpect(status().isOk());

        String checkoutBody = """
                {
                  "shippingAddress": %s,
                  "saveAddress": false,
                  "paymentMethod": "SIMULATED_CARD"
                }
                """.formatted(addressJson("Double Clicker", "15 Indiranagar", false));

        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            CountDownLatch ready = new CountDownLatch(2);
            CountDownLatch start = new CountDownLatch(1);

            Callable<Integer> checkoutTask = () -> {
                ready.countDown();
                start.await();
                return mockMvc.perform(post("/api/v1/orders")
                                .header("Authorization", "Bearer " + token)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(checkoutBody))
                        .andReturn().getResponse().getStatus();
            };

            Future<Integer> f1 = pool.submit(checkoutTask);
            Future<Integer> f2 = pool.submit(checkoutTask);
            ready.await();
            start.countDown();

            assertThat(List.of(f1.get(), f2.get())).containsExactlyInAnyOrder(201, 400);
            assertThat(productRepository.findById(tshirt.getId()).orElseThrow().getStockQuantity())
                    .isEqualTo(stockBefore - 2);

            mockMvc.perform(get("/api/v1/orders")
                            .header("Authorization", "Bearer " + token))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.content", hasSize(1)));
        } finally {
            pool.shutdown();
        }
    }

    @Test
    void concurrentDefaultAddressCreations_leaveSingleDefaultAddress() throws Exception {
        String token = registerCustomer("Address Racer", "addracer@morrow.test");

        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            CountDownLatch ready = new CountDownLatch(2);
            CountDownLatch start = new CountDownLatch(1);

            Callable<Integer> createHome = () -> {
                ready.countDown();
                start.await();
                return mockMvc.perform(post("/api/v1/addresses")
                                .header("Authorization", "Bearer " + token)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(addressJson("Home Addr", "101 Koramangala", true)))
                        .andReturn().getResponse().getStatus();
            };

            Callable<Integer> createOffice = () -> {
                ready.countDown();
                start.await();
                return mockMvc.perform(post("/api/v1/addresses")
                                .header("Authorization", "Bearer " + token)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(addressJson("Office Addr", "202 Whitefield", true)))
                        .andReturn().getResponse().getStatus();
            };

            Future<Integer> f1 = pool.submit(createHome);
            Future<Integer> f2 = pool.submit(createOffice);
            ready.await();
            start.countDown();

            assertThat(List.of(f1.get(), f2.get())).containsExactly(201, 201);

            MvcResult listRes = mockMvc.perform(get("/api/v1/addresses")
                            .header("Authorization", "Bearer " + token))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$", hasSize(2)))
                    .andReturn();

            JsonNode listJson = objectMapper.readTree(listRes.getResponse().getContentAsString());
            int defaults = 0;
            for (JsonNode addr : listJson) {
                if (addr.get("isDefault").asBoolean()) {
                    defaults++;
                }
            }
            assertThat(defaults).isEqualTo(1);
        } finally {
            pool.shutdown();
        }
    }

    private long findUserIdByCartOrCheck(String token) throws Exception {
        MvcResult me = mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(me.getResponse().getContentAsString()).get("id").asLong();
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

    private String addressJson(String recipient, String street, boolean isDefault) {
        return """
                {
                  "recipientName": "%s",
                  "phone": "+91-9876543210",
                  "streetLine1": "%s",
                  "streetLine2": "Floor 2",
                  "city": "Bengaluru",
                  "state": "Karnataka",
                  "postalCode": "560001",
                  "country": "India",
                  "isDefault": %s
                }
                """.formatted(recipient, street, isDefault);
    }
}
