# Testing Strategy & Verification Checklist

## 1. Testing Pyramid & Tooling

| Test Layer | Scope | Tools | Target Execution |
|---|---|---|---|
| **Backend Unit Tests** | Service business rules, price/shipping math, order status state machine, JWT generation/validation | JUnit 5, Mockito, AssertJ | Every commit (`mvn test`) |
| **Backend Web/Security Tests** | Controller validation (`@Valid`), HTTP status codes, RBAC (`CUSTOMER` vs `ADMIN` vs Anonymous), JSON serialization | Spring Boot `MockMvc`, `spring-security-test` | Every commit (`mvn test`) |
| **Backend Integration Tests** | Schema validation (Flyway), JPA Specifications, pessimistic locking & transaction rollback, full HTTP-to-DB flows | `@SpringBootTest`, `MockMvc`, H2 (`MODE=PostgreSQL` test profile) | Pre-merge / CI (`mvn verify`) |
| **Frontend Component & Hook Tests** | Form validation, Auth/Cart context state updates, protected route redirects, UI state rendering | Vitest, React Testing Library, UserEvent | Every commit (`npm test`) |
| **End-to-End Manual / Browser Verification** | Full user journeys across React SPA + Spring Boot + PostgreSQL | Browser / Playwright or manual QA script | End of each UI phase & pre-release |

---

## 2. Comprehensive Functional & Security Testing Checklist

### 2.1 User Registration
- [ ] Valid `fullName`, unique `email`, and compliant `password` creates user with `role = CUSTOMER`, returns `201 Created` + valid JWT.
- [ ] Password stored in `users.password_hash` is a BCrypt hash, never plain text.
- [ ] Duplicate email (including uppercase/whitespace variants like `Jane@Example.com`) returns `409 Conflict`.
- [ ] Submitting `"role": "ADMIN"` in registration JSON is ignored/rejected; created user always receives `CUSTOMER`.
- [ ] Invalid email format, blank name, or password `< 8` chars / missing complexity returns `400 Bad Request` with `validationErrors`.

### 2.2 Login & Authentication
- [ ] Valid Customer credentials return `200 OK` with JWT containing `CUSTOMER` role.
- [ ] Valid Admin credentials return `200 OK` with JWT containing `ADMIN` role.
- [ ] Wrong password or non-existent email returns identical `401 Unauthorized` (`"Invalid email or password"`).
- [ ] Disabled user (`is_active = false`) is rejected with `401 Unauthorized` / `403 Forbidden`.
- [ ] Expired, tampered, or missing Bearer token on protected endpoint returns `401 Unauthorized`.
- [ ] `GET /api/v1/auth/me` restores session on browser reload; invalid token clears `localStorage` cleanly.

### 2.3 Product Listing & Filtering
- [ ] Public `GET /api/v1/products` returns only `isActive = true` and `isDeleted = false` products.
- [ ] Pagination (`page`, `size`), keyword search (`q` on name/description/SKU), category filter, `minPrice`/`maxPrice`, `inStockOnly`, and sorting (`price_asc`, `price_desc`, `newest`, `name_asc`) return accurate results and counts.
- [ ] `minPrice > maxPrice` returns `400 Bad Request`.
- [ ] Empty result set renders UI Empty State with filter reset option.

### 2.4 Product Details
- [ ] `GET /api/v1/products/{id}` returns full product details, category, price, and current stock count.
- [ ] Requesting non-existent, inactive, or soft-deleted product returns `404 Not Found` and UI renders friendly not-found screen.
- [ ] Out-of-stock product (`stockQuantity == 0`) displays `Out of Stock` badge and disables `Add to Cart`.
- [ ] Unauthenticated user clicking `Add to Cart` is redirected to `/login?redirect=/products/:id`.

### 2.5 Shopping Cart Operations
- [ ] Adding an item creates a `cart_items` row; adding the same product again increments `quantity` instead of creating duplicate row.
- [ ] Adding or updating quantity above `product.stockQuantity` returns `409 Conflict` without mutating cart.
- [ ] Updating quantity to `<= 0` returns `400 Bad Request`; removing item deletes the row and recalculates totals.
- [ ] Subtotal, shipping fee (`₹0.00` if subtotal `>= ₹999.00`, else `₹49.00`), and total are computed accurately using `BigDecimal` (INR).
- [ ] **Unavailable product in cart**: When an admin deactivates a product or lowers stock below cart quantity after it was added, `GET /api/v1/cart` marks `available = false` with clear message and UI blocks checkout until resolved.

### 2.6 Checkout & Order Creation
- [ ] Checkout with empty cart returns `400 Bad Request`.
- [ ] Checkout with unavailable or under-stocked item returns `409 Conflict` and rolls back the entire transaction (no partial order created, no stock deducted, cart preserved).
- [ ] Successful checkout atomically:
  - Creates `orders` row with unique `order_number` and shipping address snapshot.
  - Creates `order_items` rows with snapshotted `product_name`, `product_sku`, `unit_price`, and `line_total`.
  - Decrements `products.stock_quantity` accurately.
  - Clears `cart_items` for that user.
- [ ] Selecting `"Save this address"` persists a new row in `addresses`.

### 2.7 Order History & Order Details
- [ ] Customer `GET /api/v1/orders` returns only that customer's orders sorted newest first.
- [ ] Customer requesting another customer's order ID (`GET /api/v1/orders/{otherId}`) receives `403 Forbidden`.
- [ ] Customer cancelling a `PENDING` order (`POST /api/v1/orders/{id}/cancel`) transitions status to `CANCELLED` and restores `stock_quantity`.
- [ ] Customer attempting to cancel a `CONFIRMED` or `SHIPPED` order receives `409 Conflict`.
- [ ] Subsequent admin price edits, product soft-deletion, or saved address deletion do **not** alter historical `order_items` or `orders.shipping_*` fields.

### 2.8 Admin Operations
- [ ] Admin dashboard returns accurate revenue (excluding `CANCELLED` orders), status breakdown, low-stock count, and customer count.
- [ ] Admin can create, edit, toggle availability (`isActive`), and soft-delete products.
- [ ] Admin creating product with duplicate SKU returns `409 Conflict`.
- [ ] Admin soft-deleting a product removes it from public catalog and open carts while preserving historical `order_items`.
- [ ] Admin can filter all customer orders and advance valid statuses (`PENDING -> CONFIRMED -> PROCESSING -> SHIPPED -> DELIVERED`).
- [ ] Admin cancelling an order (`PENDING`/`CONFIRMED`/`PROCESSING -> CANCELLED`) restores product stock atomically.
- [ ] Illegal status transition (e.g., `DELIVERED -> PENDING`, `CANCELLED -> CONFIRMED`) returns `409 Conflict`.

### 2.9 Authorization & Cross-Tenant Isolation
- [ ] Guest accessing `/api/v1/cart/**`, `/api/v1/orders/**`, `/api/v1/addresses/**`, `/api/v1/admin/**` gets `401 Unauthorized`.
- [ ] `CUSTOMER` accessing any `/api/v1/admin/**` endpoint gets `403 Forbidden`.
- [ ] `CUSTOMER` updating/deleting another user's `cart_items` or `addresses` gets `403 Forbidden`.
- [ ] Frontend `ProtectedRoute` restricts `/admin/**` for non-`ADMIN` accounts (displaying `"Access restricted"` for wrong roles or redirecting unauthenticated visitors to `/login`).

---

## 3. Automated Test Suites Currently Implemented

- **Backend (`backend/src/test/java/com/codealpha/ecommerce/`) — 8 test classes**:
  - `unit/` (4): `AuthServiceTest`, `CorsConfigTest`, `JwtServiceTest`, `ShippingCalculatorTest`
  - `integration/` (4): `AuthIntegrationTest`, `CatalogIntegrationTest`, `CommerceFlowIntegrationTest`, `AdminIntegrationTest` (running under `application-test.yml` with H2 `MODE=PostgreSQL`, plus live PostgreSQL 16 concurrency verification in `CommerceFlowIntegrationTest` and `AdminIntegrationTest`)
- **Frontend (`frontend/src/__tests__/`) — 13 test files**:
  - `formatCurrency.test.tsx`, `apiClient.test.ts`, `ProductListPage.test.tsx`, `ProductDetailsPage.test.tsx`, `AuthFlow.test.tsx`, `CartPage.test.tsx`, `CheckoutPage.test.tsx`, `AccountAndOrders.test.tsx`, `AdminDashboardPage.test.tsx`, `AdminProductsPage.test.tsx`, `AdminCategoriesPage.test.tsx`, `AdminInventoryPage.test.tsx`, `AdminOrdersPage.test.tsx`

---

## 3. Critical Edge Cases & Concurrency Tests

1. **Concurrent Last-Item Checkout Race Condition**:
   - **Scenario**: Product has `stockQuantity = 1`. Two customers both have `quantity = 1` in their carts and submit `POST /api/v1/orders` concurrently.
   - **Expected**: Pessimistic row lock (`SELECT ... FOR UPDATE`) serializes access; exactly **one** order succeeds (`201 Created`, `stockQuantity = 0`), and the second fails cleanly with `409 Conflict` (`InsufficientStockException`). `stock_quantity` never becomes negative.
2. **Deadlock Prevention on Multi-Item Checkout**:
   - **Scenario**: Customer A checks out `(Product 1, Product 2)` while Customer B checks out `(Product 2, Product 1)` concurrently.
   - **Expected**: Service sorts product IDs ascending prior to `FOR UPDATE` locking, preventing PostgreSQL deadlocks.
3. **Price Change Between Add-to-Cart and Checkout**:
   - **Scenario**: Customer adds product at `₹1,499.00`; Admin updates price to `₹1,799.00`; Customer refreshes cart and checks out.
   - **Expected**: Cart and Order reflect current catalog price (`₹1,799.00`), while previously placed orders preserve `₹1,499.00`.
4. **Double-Click Checkout Submission**:
   - **Scenario**: Customer double-clicks `Place Order`.
   - **Expected**: Frontend disables submit button immediately; even if two requests reach backend, the first clears `cart_items` in transaction and the second sees an empty cart (`400 Bad Request`), preventing duplicate orders.
5. **Database Constraint Enforcement**:
   - **Scenario**: Direct attempt to violate `CHECK (stock_quantity >= 0)` or `CHECK (price > 0)` or `UNIQUE (sku)` is rejected at both application validation and PostgreSQL constraint layers.

---

## 4. Phase Completion Test Reporting Standard

Every implementation phase completion report **must** include:
1. Exact build and test commands executed (`mvn test`, `mvn verify`, `npm test`, `npm run build`).
2. Actual observed pass/fail/skip counts and exit codes (no estimated or extrapolated results).
3. Any environmental constraints (e.g., PostgreSQL/Docker availability) and exact test profile used.
