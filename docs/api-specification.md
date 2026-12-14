# Morrow Market — REST API Specification

## 1. API Conventions

- **Base URL**: `/api/v1`
- **Content-Type**: `application/json`
- **Authentication**: Bearer JWT in `Authorization: Bearer <token>` header.
- **Currency & Monetary Values**: Prices and totals are denominated in **INR (`₹`)** and serialized as JSON numbers with 2 decimal precision (e.g., `49.00`, `999.00`).
- **Timestamps**: ISO-8601 UTC strings (e.g., `2026-12-14T10:15:30Z`).

### Standard Paginated Response (`PagedResponse<T>`)

```json
{
  "content": [],
  "page": 0,
  "size": 12,
  "totalElements": 42,
  "totalPages": 4,
  "first": true,
  "last": false
}
```

### Standard Error Response (`ApiErrorResponse`)

All `4xx` and `5xx` errors return a uniform JSON body:

```json
{
  "timestamp": "2026-12-14T10:15:30Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Validation failed for one or more fields",
  "path": "/api/v1/auth/register",
  "validationErrors": {
    "email": "Must be a valid email address",
    "password": "Password must be at least 8 characters"
  }
}
```

---

## 2. Authentication Endpoints

### 2.1 Register Customer
- **Method & URL**: `POST /api/v1/auth/register`
- **Purpose**: Creates a new user account with `CUSTOMER` role and returns an access token.
- **Required Role**: Public (`PermitAll`)
- **Request Body**:
```json
{
  "fullName": "Jane Doe",
  "email": "jane.doe@example.com",
  "password": "Password123"
}
```
- **Expected Response (`201 Created`)**:
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
  "tokenType": "Bearer",
  "expiresInMs": 86400000,
  "user": {
    "id": 2,
    "fullName": "Jane Doe",
    "email": "jane.doe@example.com",
    "role": "CUSTOMER"
  }
}
```
- **Possible Error Responses**:
  - `400 Bad Request`: Invalid email format, blank `fullName`, weak password.
  - `409 Conflict`: Email already registered (`"An account with this email already exists"`).

### 2.2 Login
- **Method & URL**: `POST /api/v1/auth/login`
- **Purpose**: Authenticates a `CUSTOMER` or `ADMIN` and returns a signed JWT.
- **Required Role**: Public (`PermitAll`)
- **Request Body**:
```json
{
  "email": "jane.doe@example.com",
  "password": "Password123"
}
```
- **Expected Response (`200 OK`)**: Same structure as `201 Created` above (`AuthResponse`).
- **Possible Error Responses**:
  - `400 Bad Request`: Missing email or password.
  - `401 Unauthorized`: Invalid credentials or inactive account.

### 2.3 Get Current Authenticated User
- **Method & URL**: `GET /api/v1/auth/me`
- **Purpose**: Validates the active JWT and returns the current user profile.
- **Required Role**: `CUSTOMER` or `ADMIN`
- **Request Body**: None
- **Expected Response (`200 OK`)**:
```json
{
  "id": 2,
  "fullName": "Jane Doe",
  "email": "jane.doe@example.com",
  "role": "CUSTOMER"
}
```
- **Possible Error Responses**:
  - `401 Unauthorized`: Missing, malformed, or expired JWT.

---

## 3. Category Endpoints (Public Read)

### 3.1 List Categories
- **Method & URL**: `GET /api/v1/categories`
- **Purpose**: Lists all product categories for navigation and catalog filters.
- **Required Role**: Public (`PermitAll`)
- **Request Body**: None
- **Expected Response (`200 OK`)**:
```json
[
  {
    "id": 1,
    "name": "Electronics",
    "slug": "electronics",
    "description": "Audio, accessories, and smart devices"
  }
]
```
- **Possible Error Responses**: `500 Internal Server Error` (unexpected failure).

---

## 4. Product Endpoints (Public Catalog)

### 4.1 List & Filter Products
- **Method & URL**: `GET /api/v1/products`
- **Purpose**: Retrieves paginated active (`isActive = true`, `isDeleted = false`) products with search, filtering, and sorting.
- **Required Role**: Public (`PermitAll`)
- **Query Parameters**:
  - `q` (string, optional): Keyword search across product `name`, `description`, `sku`.
  - `categoryId` (number, optional): Filter by category ID.
  - `categorySlug` (string, optional): Filter by category slug.
  - `minPrice` (decimal, optional): Minimum unit price.
  - `maxPrice` (decimal, optional): Maximum unit price.
  - `inStockOnly` (boolean, optional, default `false`): If `true`, returns only `stockQuantity > 0`.
  - `sort` (string, optional, default `newest`): `newest` | `price_asc` | `price_desc` | `name_asc`.
  - `page` (number, optional, default `0`), `size` (number, optional, default `12`, max `50`).
- **Request Body**: None
- **Expected Response (`200 OK`)**: `PagedResponse<ProductResponse>`
```json
{
  "content": [
    {
      "id": 10,
      "name": "Wireless Noise-Cancelling Headphones",
      "slug": "wireless-noise-cancelling-headphones",
      "sku": "ELC-1001",
      "description": "Over-ear Bluetooth 5.3 headphones with 30-hour battery life.",
      "price": 2499.00,
      "stockQuantity": 25,
      "imageUrl": "https://images.example.com/headphones.jpg",
      "active": true,
      "inStock": true,
      "category": {
        "id": 1,
        "name": "Electronics",
        "slug": "electronics",
        "description": "Everyday electronics and audio essentials."
      },
      "createdAt": "2026-12-10T08:00:00Z"
    }
  ],
  "page": 0,
  "size": 12,
  "totalElements": 1,
  "totalPages": 1,
  "first": true,
  "last": true
}
```
- **Possible Error Responses**:
  - `400 Bad Request`: Invalid `minPrice > maxPrice`, negative price, or invalid pagination/sort parameters.

### 4.2 Get Product Details by ID
- **Method & URL**: `GET /api/v1/products/{id}`
- **Purpose**: Retrieves full details for a single active, non-deleted product.
- **Required Role**: Public (`PermitAll`)
- **Request Body**: None
- **Expected Response (`200 OK`)**: Single `ProductResponse` object.
- **Possible Error Responses**:
  - `404 Not Found`: Product does not exist, is soft-deleted, or is inactive.

---

## 5. Shopping Cart Endpoints

> All cart endpoints operate strictly on the authenticated `CUSTOMER`'s cart.

### 5.1 Get Current Cart
- **Method & URL**: `GET /api/v1/cart`
- **Purpose**: Retrieves the customer's cart items, live prices, stock validation flags, and calculated totals.
- **Required Role**: `CUSTOMER`
- **Request Body**: None
- **Expected Response (`200 OK`)**:
```json
{
  "items": [
    {
      "id": 5,
      "productId": 10,
      "productName": "Wireless Noise-Cancelling Headphones",
      "productSlug": "wireless-noise-cancelling-headphones",
      "categoryName": "Electronics",
      "productImageUrl": "https://images.example.com/headphones.jpg",
      "unitPrice": 2499.00,
      "quantity": 2,
      "lineTotal": 4998.00,
      "stockQuantity": 25,
      "available": true,
      "availabilityMessage": null
    }
  ],
  "totalItems": 2,
  "subtotalAmount": 4998.00,
  "estimatedShippingAmount": 0.00,
  "estimatedTotalAmount": 4998.00,
  "hasUnavailableItems": false
}
```
- **Possible Error Responses**:
  - `401 Unauthorized`: Unauthenticated request.
  - `403 Forbidden`: User does not have `CUSTOMER` role.

### 5.2 Add Item to Cart
- **Method & URL**: `POST /api/v1/cart/items`
- **Purpose**: Adds a product to the cart or increments quantity if already present.
- **Required Role**: `CUSTOMER`
- **Request Body**:
```json
{
  "productId": 10,
  "quantity": 1
}
```
- **Expected Response (`200 OK`)**: Updated `CartResponse`.
- **Possible Error Responses**:
  - `400 Bad Request`: `productId` null or `quantity < 1`.
  - `401 Unauthorized` / `403 Forbidden`.
  - `404 Not Found`: Product not found or unavailable (`isActive = false` or `isDeleted = true`).
  - `409 Conflict`: Total requested quantity exceeds available `stockQuantity`.

### 5.3 Update Cart Item Quantity
- **Method & URL**: `PUT /api/v1/cart/items/{itemId}`
- **Purpose**: Updates the quantity of an existing cart line item (must belong to current user).
- **Required Role**: `CUSTOMER`
- **Request Body**:
```json
{
  "quantity": 3
}
```
- **Expected Response (`200 OK`)**: Updated `CartResponse`.
- **Possible Error Responses**:
  - `400 Bad Request`: `quantity < 1`.
  - `403 Forbidden`: Cart item belongs to a different user.
  - `404 Not Found`: Cart item not found.
  - `409 Conflict`: Product is inactive or requested quantity exceeds `stockQuantity`.

### 5.4 Remove Item from Cart
- **Method & URL**: `DELETE /api/v1/cart/items/{itemId}`
- **Purpose**: Removes a single line item from the customer's cart.
- **Required Role**: `CUSTOMER`
- **Request Body**: None
- **Expected Response (`200 OK`)**: Updated `CartResponse`.
- **Possible Error Responses**:
  - `403 Forbidden`: Cart item belongs to another user.
  - `404 Not Found`: Cart item not found.

### 5.5 Clear Cart
- **Method & URL**: `DELETE /api/v1/cart`
- **Purpose**: Removes all items from the customer's cart.
- **Required Role**: `CUSTOMER`
- **Request Body**: None
- **Expected Response (`204 No Content`)**
- **Possible Error Responses**:
  - `401 Unauthorized` / `403 Forbidden`.

---

## 6. Shipping Address Endpoints

### 6.1 List Saved Addresses
- **Method & URL**: `GET /api/v1/addresses`
- **Purpose**: Lists all saved shipping addresses for the authenticated customer.
- **Required Role**: `CUSTOMER`
- **Request Body**: None
- **Expected Response (`200 OK`)**: Array of `AddressResponse`.
```json
[
  {
    "id": 3,
    "recipientName": "Ananya Sharma",
    "phone": "+91-9876543210",
    "streetLine1": "42 MG Road",
    "streetLine2": "Indiranagar",
    "city": "Bengaluru",
    "state": "Karnataka",
    "postalCode": "560038",
    "country": "India",
    "isDefault": true
  }
]
```
- **Possible Error Responses**: `401 Unauthorized`, `403 Forbidden`.

### 6.2 Create Saved Address
- **Method & URL**: `POST /api/v1/addresses`
- **Purpose**: Saves a new shipping address for the customer.
- **Required Role**: `CUSTOMER`
- **Request Body**:
```json
{
  "recipientName": "Ananya Sharma",
  "phone": "+91-9876543210",
  "streetLine1": "42 MG Road",
  "streetLine2": "Indiranagar",
  "city": "Bengaluru",
  "state": "Karnataka",
  "postalCode": "560038",
  "country": "India",
  "isDefault": true
}
```
- **Expected Response (`201 Created`)**: `AddressResponse`.
- **Possible Error Responses**: `400 Bad Request` (missing required fields), `401 Unauthorized`.

### 6.3 Update Saved Address
- **Method & URL**: `PUT /api/v1/addresses/{id}`
- **Purpose**: Updates an existing saved shipping address owned by the customer; clears prior default flag when `isDefault` is `true`.
- **Required Role**: `CUSTOMER`
- **Request Body**: Same schema as `POST /api/v1/addresses`.
- **Expected Response (`200 OK`)**: Updated `AddressResponse`.
- **Possible Error Responses**: `400 Bad Request`, `403 Forbidden` (not owner), `404 Not Found`.

### 6.4 Delete Saved Address
- **Method & URL**: `DELETE /api/v1/addresses/{id}`
- **Purpose**: Deletes a saved address owned by the customer (past orders keep their snapshot).
- **Required Role**: `CUSTOMER`
- **Request Body**: None
- **Expected Response (`204 No Content`)**
- **Possible Error Responses**: `403 Forbidden` (not owner), `404 Not Found`.

---

## 7. Order & Checkout Endpoints (Customer)

### 7.1 Checkout / Place Order
- **Method & URL**: `POST /api/v1/orders`
- **Purpose**: Validates cart items, locks and deducts inventory, snapshots shipping address and line items, creates an order, and clears the cart atomically.
- **Required Role**: `CUSTOMER`
- **Request Body** (either `addressId` OR inline `shippingAddress` must be provided):
```json
{
  "addressId": 3,
  "shippingAddress": null,
  "saveAddress": false,
  "paymentMethod": "SIMULATED_CARD",
  "notes": "Leave package at front porch"
}
```
- **Expected Response (`201 Created`)**:
```json
{
  "id": 101,
  "orderNumber": "ORD-20261214-8F3A12",
  "status": "PENDING",
  "paymentMethod": "SIMULATED_CARD",
  "paymentStatus": "PAID",
  "subtotalAmount": 4998.00,
  "shippingAmount": 0.00,
  "totalAmount": 4998.00,
  "shippingAddress": {
    "recipientName": "Ananya Sharma",
    "phone": "+91-9876543210",
    "streetLine1": "42 MG Road",
    "streetLine2": "Indiranagar",
    "city": "Bengaluru",
    "state": "Karnataka",
    "postalCode": "560038",
    "country": "India"
  },
  "notes": "Leave package at front porch",
  "items": [
    {
      "id": 201,
      "productId": 10,
      "productName": "Wireless Noise-Cancelling Headphones",
      "productSku": "ELC-1001",
      "unitPrice": 2499.00,
      "quantity": 2,
      "lineTotal": 4998.00
    }
  ],
  "createdAt": "2026-12-14T11:00:00Z",
  "updatedAt": "2026-12-14T11:00:00Z"
}
```
- **Possible Error Responses**:
  - `400 Bad Request`: Empty cart, missing address details, invalid `paymentMethod`.
  - `403 Forbidden`: `addressId` belongs to another user, or user is not `CUSTOMER`.
  - `404 Not Found`: Referenced `addressId` not found.
  - `409 Conflict`: One or more cart items are inactive, deleted, or have insufficient stock.

### 7.2 Get Customer Order History
- **Method & URL**: `GET /api/v1/orders`
- **Purpose**: Lists paginated orders placed by the authenticated customer (newest first).
- **Required Role**: `CUSTOMER`
- **Query Parameters**: `page` (default `0`), `size` (default `10`).
- **Request Body**: None
- **Expected Response (`200 OK`)**: `PagedResponse<OrderResponse>`
- **Possible Error Responses**: `401 Unauthorized`, `403 Forbidden`.

### 7.3 Get Customer Order Details
- **Method & URL**: `GET /api/v1/orders/{id}`
- **Purpose**: Retrieves detailed order receipt and line items for a single order owned by the customer.
- **Required Role**: `CUSTOMER`
- **Request Body**: None
- **Expected Response (`200 OK`)**: `OrderResponse`
- **Possible Error Responses**:
  - `403 Forbidden`: Order belongs to a different customer.
  - `404 Not Found`: Order not found.

### 7.4 Cancel Own Pending Order
- **Method & URL**: `POST /api/v1/orders/{id}/cancel`
- **Purpose**: Allows customer to cancel their own order if status is `PENDING`, restoring product stock atomically.
- **Required Role**: `CUSTOMER`
- **Request Body**: None
- **Expected Response (`200 OK`)**: Updated `OrderResponse` (`status: "CANCELLED"`).
- **Possible Error Responses**:
  - `403 Forbidden`: Order belongs to another user.
  - `404 Not Found`: Order not found.
  - `409 Conflict`: Order is no longer `PENDING` (already confirmed/shipped/delivered/cancelled).

---

## 8. Admin Endpoints

> All `/api/v1/admin/**` endpoints strictly require `ROLE_ADMIN` (`@PreAuthorize("hasRole('ADMIN')")` and `SecurityConfig`). Unauthenticated requests receive `401 Unauthorized`; `CUSTOMER` requests receive `403 Forbidden`.

### 8.1 Admin Dashboard Statistics
- **Method & URL**: `GET /api/v1/admin/dashboard`
- **Purpose**: Returns real-time database-derived product, inventory, customer, revenue, and order metrics. Low-stock threshold defaults to `5` (`1 <= stockQuantity <= 5`, configurable via `APP_LOW_STOCK_THRESHOLD`).
- **Required Role**: `ADMIN`
- **Expected Response (`200 OK`)**:
```json
{
  "totalProducts": 6,
  "activeProducts": 6,
  "outOfStockProducts": 0,
  "lowStockProducts": 1,
  "lowStockThreshold": 5,
  "totalCustomers": 12,
  "totalOrders": 18,
  "ordersAwaitingProcessing": 4,
  "totalRevenue": 42500.00,
  "ordersByStatus": {
    "PENDING": 2,
    "CONFIRMED": 2,
    "PROCESSING": 3,
    "SHIPPED": 4,
    "DELIVERED": 6,
    "CANCELLED": 1
  },
  "recentOrders": []
}
```
- **Possible Error Responses**: `401 Unauthorized`, `403 Forbidden`.

### 8.2 Admin Category Management
- **`GET /api/v1/admin/categories`** (`ADMIN`): Lists all categories sorted by name (`200 OK`).
- **`POST /api/v1/admin/categories`** (`ADMIN`): Creates a category (`name` [2–100 chars, required], optional lowercase `slug` [auto-derived from `name` if blank], optional `description`). Returns `201 Created`; `400 Bad Request` on validation failure; `409 Conflict` if duplicate name or slug.
- **`PUT /api/v1/admin/categories/{id}`** (`ADMIN`): Updates category `name`, `slug`, and `description`. Returns `200 OK`; `400 Bad Request`; `404 Not Found`; `409 Conflict` on duplicate name/slug.
- **`DELETE /api/v1/admin/categories/{id}`** (`ADMIN`): Deletes an empty category. Returns `204 No Content`; `404 Not Found`; `409 Conflict` if any products are assigned to the category.

### 8.3 Admin Product Management
- **`GET /api/v1/admin/products`** (`ADMIN`): Lists paginated non-deleted products (including inactive and out-of-stock). Query params: `q`, `categoryId`, `active`, `lowStock`, `sort` (`newest`, `price_asc`, `price_desc`, `name_asc`), `page` (default `0`), `size` (default `12`, max `50`). Returns `200 OK` (`PagedResponse<ProductResponse>`).
- **`GET /api/v1/admin/products/{id}`** (`ADMIN`): Retrieves a single non-deleted product (including inactive). Returns `200 OK` (`ProductResponse`) or `404 Not Found`.
- **`POST /api/v1/admin/products`** (`ADMIN`): Creates a catalog product.
  - Validation: `name` (2–200 chars), optional lowercase `slug` (auto-derived from `name` if blank), `sku` (2–64 chars, stored uppercase), `categoryId` (must exist), `description` (required), `price` (`>= 0.01`, max 2 decimals), `stockQuantity` (`>= 0`), optional `imageUrl` (`http(s)://...`), `active` (`@NotNull`).
  - Returns `201 Created` (`ProductResponse`); `400 Bad Request`; `404 Not Found` (missing category); `409 Conflict` (duplicate SKU or slug).
- **`PUT /api/v1/admin/products/{id}`** (`ADMIN`): Locks product row (`FOR UPDATE`) and updates metadata, category, price, stock, and availability. Same validation as `POST`. Preserves historical `order_items` snapshots. Returns `200 OK`; `400`/`404`/`409`.
- **`PATCH /api/v1/admin/products/{id}/availability`** (`ADMIN`): Toggles `active` (`{"active": false}`). Returns `200 OK` (`ProductResponse`); `400`/`404`.
- **`DELETE /api/v1/admin/products/{id}`** (`ADMIN`): Soft-deletes the product (`deleted = true`, `active = false`) and removes it from open `cart_items` while preserving historical `order_items` references. Returns `204 No Content` or `404 Not Found`.

### 8.4 Admin Inventory Management
- **`GET /api/v1/admin/inventory`** (`ADMIN`): Returns inventory overview (`lowStockThreshold`, `totalProducts`, `lowStockProducts`, `outOfStockProducts`, and paginated `items` sorted by `stockQuantity ASC`). Query params: `q`, `categoryId`, `lowStockOnly`, `outOfStockOnly`, `page`, `size`. Returns `200 OK` (`AdminInventoryResponse`).
- **`PUT /api/v1/admin/products/{id}/stock`** (`ADMIN`): Acquires a `PESSIMISTIC_WRITE` row lock on the product and updates stock safely.
  - Request Body (`UpdateStockRequest`): Provide **either** `stockQuantity` (non-negative integer target) **or** `adjustment` (signed integer delta, e.g. `+5` or `-2`), not both.
  - Validation: Rejects ambiguous/empty payloads and any resulting `stockQuantity < 0` with `400 Bad Request`.
  - Returns `200 OK` (`InventoryItemResponse`); `400 Bad Request`; `404 Not Found`.

### 8.5 Admin Order Management
- **`GET /api/v1/admin/orders`** (`ADMIN`): Retrieves paginated orders across all customers (newest first). Query params: `status` (optional `OrderStatus`), `q` (optional search by `orderNumber`, customer name, or customer email), `page` (default `0`), `size` (default `12`, max `50`). Returns `200 OK` (`PagedResponse<AdminOrderSummaryResponse>`).
- **`GET /api/v1/admin/orders/{id}`** (`ADMIN`): Retrieves full order details, customer summary, shipping address snapshot, line items, and `allowedNextStatuses`. Returns `200 OK` (`AdminOrderDetailResponse`) or `404 Not Found`.
- **`PUT /api/v1/admin/orders/{id}/status`** (`ADMIN`): Locks the order row (`FOR UPDATE`) and applies a validated state transition.
  - Request Body: `{"status": "CONFIRMED"}` (`@NotNull OrderStatus`).
  - **Permitted Transitions**:
    - `PENDING` -> `CONFIRMED`, `CANCELLED`
    - `CONFIRMED` -> `PROCESSING`, `CANCELLED`
    - `PROCESSING` -> `SHIPPED`, `CANCELLED`
    - `SHIPPED` -> `DELIVERED`
    - `DELIVERED` -> *(terminal — none)*
    - `CANCELLED` -> *(terminal — none)*
  - **Stock & Payment Semantics**: Forward transitions never modify stock. Transitioning to `CANCELLED` restores product stock atomically (`FOR UPDATE` in ascending ID order) and marks `SIMULATED_CARD` `PAID` orders as `REFUNDED` (bookkeeping only; no external gateway). Marking `CASH_ON_DELIVERY` orders `DELIVERED` updates `paymentStatus` to `PAID`.
  - Returns `200 OK` (`AdminOrderDetailResponse`); `400 Bad Request` (invalid enum); `404 Not Found`; `409 Conflict` (disallowed transition).
