# Morrow Market — Database Design & Relational Schema (PostgreSQL)

## 1. Design Principles

The database schema is normalized to **Third Normal Form (3NF)** for transactional entities while intentionally **snapshotting immutable purchase-time attributes** on `orders` and `order_items` to guarantee historical accuracy.

Key design guarantees:
1. **Referential Integrity**: Strict foreign key constraints with deliberate `ON DELETE` policies (`RESTRICT` on ordered products, `CASCADE` on order items & user cart/addresses, `SET NULL` on order-to-address reference).
2. **Inventory Consistency**: `products.stock_quantity` has a database `CHECK (stock_quantity >= 0)` constraint alongside pessimistic row-level locking (`SELECT ... FOR UPDATE`) during order placement and cancellation.
3. **Order History Preservation**:
   - `order_items` snapshots `product_name`, `product_sku`, `unit_price`, and `line_total` at purchase time so catalog price changes or soft-deletions never rewrite historical receipts.
   - `orders` snapshots the full shipping address so editing or deleting a saved row in `addresses` never mutates past orders.
   - `products` uses soft-deletion (`is_deleted = true`, `is_active = false`) instead of hard `DELETE` when linked to historical orders (`ON DELETE RESTRICT`).
4. **Monetary Precision**: All prices and totals use `NUMERIC(12, 2)` (mapped to Java `BigDecimal`).

---

## 2. Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    USERS ||--o{ ADDRESSES : "saves"
    USERS ||--o{ CART_ITEMS : "holds"
    USERS ||--o{ ORDERS : "places"
    CATEGORIES ||--o{ PRODUCTS : "classifies"
    PRODUCTS ||--o{ CART_ITEMS : "referenced_in"
    PRODUCTS ||--o{ ORDER_ITEMS : "ordered_as"
    ADDRESSES |o--o{ ORDERS : "optional_source_for"
    ORDERS ||--|{ ORDER_ITEMS : "contains"

    USERS {
        bigint id PK
        varchar full_name
        varchar email UK
        varchar password_hash
        varchar role
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    CATEGORIES {
        bigint id PK
        varchar name UK
        varchar slug UK
        text description
        timestamptz created_at
        timestamptz updated_at
    }

    PRODUCTS {
        bigint id PK
        bigint category_id FK
        varchar name
        varchar slug UK
        varchar sku UK
        text description
        numeric price
        integer stock_quantity
        varchar image_url
        boolean is_active
        boolean is_deleted
        timestamptz created_at
        timestamptz updated_at
    }

    ADDRESSES {
        bigint id PK
        bigint user_id FK
        varchar recipient_name
        varchar phone
        varchar street_line1
        varchar street_line2
        varchar city
        varchar state
        varchar postal_code
        varchar country
        boolean is_default
        timestamptz created_at
        timestamptz updated_at
    }

    CART_ITEMS {
        bigint id PK
        bigint user_id FK
        bigint product_id FK
        integer quantity
        timestamptz created_at
        timestamptz updated_at
    }

    ORDERS {
        bigint id PK
        varchar order_number UK
        bigint user_id FK
        bigint address_id FK
        varchar status
        varchar payment_method
        varchar payment_status
        numeric subtotal_amount
        numeric shipping_amount
        numeric total_amount
        varchar shipping_recipient_name
        varchar shipping_phone
        varchar shipping_street_line1
        varchar shipping_street_line2
        varchar shipping_city
        varchar shipping_state
        varchar shipping_postal_code
        varchar shipping_country
        text notes
        timestamptz created_at
        timestamptz updated_at
    }

    ORDER_ITEMS {
        bigint id PK
        bigint order_id FK
        bigint product_id FK
        varchar product_name
        varchar product_sku
        numeric unit_price
        integer quantity
        numeric line_total
        timestamptz created_at
    }
```

---

## 3. Relationship Summary

| Parent Table | Child Table | Cardinality | Foreign Key | `ON DELETE` Policy | Rationale |
|---|---|---|---|---|---|
| `users` | `addresses` | One-to-Many (`1:N`) | `addresses.user_id -> users.id` | `CASCADE` | Saved addresses belong exclusively to a user |
| `users` | `cart_items` | One-to-Many (`1:N`) | `cart_items.user_id -> users.id` | `CASCADE` | Cart items belong exclusively to a user |
| `users` | `orders` | One-to-Many (`1:N`) | `orders.user_id -> users.id` | `RESTRICT` | Financial/order records must not be silently dropped |
| `categories` | `products` | One-to-Many (`1:N`) | `products.category_id -> categories.id` | `RESTRICT` | Prevents deleting a category that still holds products |
| `products` | `cart_items` | One-to-Many (`1:N`) | `cart_items.product_id -> products.id` | `CASCADE` | Hard purge of un-ordered product cleans up carts |
| `products` | `order_items` | One-to-Many (`1:N`) | `order_items.product_id -> products.id` | `RESTRICT` | Prevents deleting ordered products; use soft-delete (`is_deleted`) |
| `addresses` | `orders` | One-to-Many (`1:N`, optional) | `orders.address_id -> addresses.id` | `SET NULL` | User can delete saved address without affecting past orders |
| `orders` | `order_items` | One-to-Many (`1:N`) | `order_items.order_id -> orders.id` | `CASCADE` | Order items have no independent lifecycle outside an order |

---

## 4. Detailed Table Specifications

### 4.1 `users`
Stores customer and administrator accounts.

| Column | PostgreSQL Type | Nullable | Default / Identity | Constraints & Keys | Notes |
|---|---|---|---|---|---|
| `id` | `BIGINT` | `NOT NULL` | `GENERATED ALWAYS AS IDENTITY` | `PRIMARY KEY` | Surrogate key |
| `full_name` | `VARCHAR(120)` | `NOT NULL` | — | `CHECK (char_length(trim(full_name)) >= 2)` | Display name |
| `email` | `VARCHAR(255)` | `NOT NULL` | — | `UNIQUE` (stored lowercase) | Login identifier |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | — | — | BCrypt hash (`$2a$`/`$2b$`) |
| `role` | `VARCHAR(20)` | `NOT NULL` | `'CUSTOMER'` | `CHECK (role IN ('CUSTOMER', 'ADMIN'))` | RBAC role |
| `is_active` | `BOOLEAN` | `NOT NULL` | `TRUE` | — | Account enabled flag |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Last update timestamp |

**Indexes**: Unique index on `LOWER(email)` (`uq_users_email_lower`).

---

### 4.2 `categories`
Stores product catalog categories managed by Admins.

| Column | PostgreSQL Type | Nullable | Default / Identity | Constraints & Keys | Notes |
|---|---|---|---|---|---|
| `id` | `BIGINT` | `NOT NULL` | `GENERATED ALWAYS AS IDENTITY` | `PRIMARY KEY` | Surrogate key |
| `name` | `VARCHAR(100)` | `NOT NULL` | — | `UNIQUE` | Category display name |
| `slug` | `VARCHAR(120)` | `NOT NULL` | — | `UNIQUE` | URL-friendly identifier |
| `description` | `TEXT` | `NULL` | — | — | Optional summary |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Last update timestamp |

---

### 4.3 `products`
Stores store catalog items, pricing, availability, and inventory stock.

| Column | PostgreSQL Type | Nullable | Default / Identity | Constraints & Keys | Notes |
|---|---|---|---|---|---|
| `id` | `BIGINT` | `NOT NULL` | `GENERATED ALWAYS AS IDENTITY` | `PRIMARY KEY` | Surrogate key |
| `category_id` | `BIGINT` | `NOT NULL` | — | `FK -> categories(id) ON DELETE RESTRICT` | Parent category |
| `name` | `VARCHAR(200)` | `NOT NULL` | — | `CHECK (char_length(trim(name)) >= 2)` | Product title |
| `slug` | `VARCHAR(220)` | `NOT NULL` | — | `UNIQUE` | URL-friendly unique slug |
| `sku` | `VARCHAR(64)` | `NOT NULL` | — | `UNIQUE` | Stock Keeping Unit |
| `description` | `TEXT` | `NOT NULL` | — | — | Detailed product description |
| `price` | `NUMERIC(12, 2)` | `NOT NULL` | — | `CHECK (price > 0)` | Unit selling price |
| `stock_quantity` | `INTEGER` | `NOT NULL` | `0` | `CHECK (stock_quantity >= 0)` | Available inventory |
| `image_url` | `VARCHAR(1000)` | `NULL` | — | — | Primary product image URL |
| `is_active` | `BOOLEAN` | `NOT NULL` | `TRUE` | — | Admin visibility/availability toggle |
| `is_deleted` | `BOOLEAN` | `NOT NULL` | `FALSE` | — | Soft-delete flag preserving `order_items` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Last update timestamp |

**Indexes**:
- `idx_products_category_id` on `(category_id)`
- `idx_products_active_catalog` on `(is_deleted, is_active, category_id, price)`
- `idx_products_created_at` on `(created_at DESC)`

---

### 4.4 `addresses`
Stores reusable customer shipping addresses.

| Column | PostgreSQL Type | Nullable | Default / Identity | Constraints & Keys | Notes |
|---|---|---|---|---|---|
| `id` | `BIGINT` | `NOT NULL` | `GENERATED ALWAYS AS IDENTITY` | `PRIMARY KEY` | Surrogate key |
| `user_id` | `BIGINT` | `NOT NULL` | — | `FK -> users(id) ON DELETE CASCADE` | Owning customer |
| `recipient_name` | `VARCHAR(120)` | `NOT NULL` | — | — | Receiver full name |
| `phone` | `VARCHAR(30)` | `NOT NULL` | — | — | Delivery contact number |
| `street_line1` | `VARCHAR(255)` | `NOT NULL` | — | — | Primary street address |
| `street_line2` | `VARCHAR(255)` | `NULL` | — | — | Apt / suite / landmark |
| `city` | `VARCHAR(100)` | `NOT NULL` | — | — | City |
| `state` | `VARCHAR(100)` | `NOT NULL` | — | — | State / province |
| `postal_code` | `VARCHAR(20)` | `NOT NULL` | — | — | ZIP / postal code |
| `country` | `VARCHAR(100)` | `NOT NULL` | `'India'` | — | Country |
| `is_default` | `BOOLEAN` | `NOT NULL` | `FALSE` | — | Default address indicator |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Last update timestamp |

**Indexes**:
- `idx_addresses_user_id` on `(user_id)`
- Note: At most one default address per user (`is_default = TRUE`) is enforced transactionally in `AddressService` when creating or updating addresses.

---

### 4.5 `cart_items`
Stores persistent shopping cart line items for authenticated customers.

| Column | PostgreSQL Type | Nullable | Default / Identity | Constraints & Keys | Notes |
|---|---|---|---|---|---|
| `id` | `BIGINT` | `NOT NULL` | `GENERATED ALWAYS AS IDENTITY` | `PRIMARY KEY` | Surrogate key |
| `user_id` | `BIGINT` | `NOT NULL` | — | `FK -> users(id) ON DELETE CASCADE` | Cart owner |
| `product_id` | `BIGINT` | `NOT NULL` | — | `FK -> products(id) ON DELETE CASCADE` | Catalog item |
| `quantity` | `INTEGER` | `NOT NULL` | — | `CHECK (quantity > 0)` | Requested quantity |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Added timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Last modified timestamp |

**Unique Constraints & Indexes**:
- `uq_cart_items_user_product` `UNIQUE (user_id, product_id)` — prevents duplicate rows for the same product in a user's cart.
- `idx_cart_items_user_id` on `(user_id)`.

---

### 4.6 `orders`
Stores placed customer orders, payment status, totals, and immutable shipping address snapshots.

| Column | PostgreSQL Type | Nullable | Default / Identity | Constraints & Keys | Notes |
|---|---|---|---|---|---|
| `id` | `BIGINT` | `NOT NULL` | `GENERATED ALWAYS AS IDENTITY` | `PRIMARY KEY` | Surrogate key |
| `order_number` | `VARCHAR(32)` | `NOT NULL` | — | `UNIQUE` | Human-readable ref (e.g., `ORD-20261214-A1B2C3`) |
| `user_id` | `BIGINT` | `NOT NULL` | — | `FK -> users(id) ON DELETE RESTRICT` | Ordering customer |
| `address_id` | `BIGINT` | `NULL` | — | `FK -> addresses(id) ON DELETE SET NULL` | Optional reference to saved address |
| `status` | `VARCHAR(20)` | `NOT NULL` | `'PENDING'` | `CHECK (status IN ('PENDING','CONFIRMED','PROCESSING','SHIPPED','DELIVERED','CANCELLED'))` | Order lifecycle state |
| `payment_method` | `VARCHAR(30)` | `NOT NULL` | — | `CHECK (payment_method IN ('CASH_ON_DELIVERY','SIMULATED_CARD'))` | Checkout payment choice |
| `payment_status` | `VARCHAR(20)` | `NOT NULL` | — | `CHECK (payment_status IN ('PENDING','PAID','REFUNDED'))` | Payment tracking state |
| `subtotal_amount` | `NUMERIC(12, 2)` | `NOT NULL` | — | `CHECK (subtotal_amount >= 0)` | Sum of `order_items.line_total` |
| `shipping_amount` | `NUMERIC(12, 2)` | `NOT NULL` | `0.00` | `CHECK (shipping_amount >= 0)` | Shipping fee at checkout |
| `total_amount` | `NUMERIC(12, 2)` | `NOT NULL` | — | `CHECK (total_amount >= 0)` | `subtotal_amount + shipping_amount` |
| `shipping_recipient_name` | `VARCHAR(120)` | `NOT NULL` | — | — | Snapshot of recipient |
| `shipping_phone` | `VARCHAR(30)` | `NOT NULL` | — | — | Snapshot of phone |
| `shipping_street_line1` | `VARCHAR(255)` | `NOT NULL` | — | — | Snapshot of street line 1 |
| `shipping_street_line2` | `VARCHAR(255)` | `NULL` | — | — | Snapshot of street line 2 |
| `shipping_city` | `VARCHAR(100)` | `NOT NULL` | — | — | Snapshot of city |
| `shipping_state` | `VARCHAR(100)` | `NOT NULL` | — | — | Snapshot of state |
| `shipping_postal_code` | `VARCHAR(20)` | `NOT NULL` | — | — | Snapshot of postal code |
| `shipping_country` | `VARCHAR(100)` | `NOT NULL` | — | — | Snapshot of country |
| `notes` | `TEXT` | `NULL` | — | — | Optional delivery instructions |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Order placement timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Last status update timestamp |

**Indexes**:
- `idx_orders_user_created` on `(user_id, created_at DESC)`
- `idx_orders_status_created` on `(status, created_at DESC)`

---

### 4.7 `order_items`
Stores immutable line items belonging to an order.

| Column | PostgreSQL Type | Nullable | Default / Identity | Constraints & Keys | Notes |
|---|---|---|---|---|---|
| `id` | `BIGINT` | `NOT NULL` | `GENERATED ALWAYS AS IDENTITY` | `PRIMARY KEY` | Surrogate key |
| `order_id` | `BIGINT` | `NOT NULL` | — | `FK -> orders(id) ON DELETE CASCADE` | Parent order |
| `product_id` | `BIGINT` | `NOT NULL` | — | `FK -> products(id) ON DELETE RESTRICT` | Original product reference |
| `product_name` | `VARCHAR(200)` | `NOT NULL` | — | — | Snapshot of product name at purchase |
| `product_sku` | `VARCHAR(64)` | `NOT NULL` | — | — | Snapshot of SKU at purchase |
| `unit_price` | `NUMERIC(12, 2)` | `NOT NULL` | — | `CHECK (unit_price > 0)` | Snapshot of unit price at purchase |
| `quantity` | `INTEGER` | `NOT NULL` | — | `CHECK (quantity > 0)` | Ordered units |
| `line_total` | `NUMERIC(12, 2)` | `NOT NULL` | — | `CHECK (line_total > 0)` | `unit_price * quantity` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Creation timestamp |

**Indexes**:
- `idx_order_items_order_id` on `(order_id)`
- `idx_order_items_product_id` on `(product_id)`

---

## 5. Inventory Consistency & Concurrency Control Strategy

To prevent overselling when multiple customers attempt to purchase the last units simultaneously:
1. During `OrderService.placeOrder(userId, checkoutRequest)` (inside `@Transactional`):
   - Collect all distinct `productId` values from the user's `cart_items`.
   - Sort `productIds` in **ascending numerical order** before locking to eliminate circular-wait deadlocks.
   - Fetch products via `ProductRepository.findAllByIdInOrderByIdAscWithLock(List<Long> ids)` annotated with `@Lock(LockModeType.PESSIMISTIC_WRITE)` (emits `SELECT ... FROM products WHERE id IN (...) ORDER BY id FOR UPDATE`).
   - Validate for each item: product exists, `isDeleted == false`, `isActive == true`, and `stockQuantity >= requestedQuantity`.
   - Deduct `stockQuantity` on each locked entity and persist via JPA dirty checking before inserting `orders` and `order_items`.
2. During order cancellation (`PENDING` by customer, or `PENDING`/`CONFIRMED`/`PROCESSING` by admin):
   - Lock the order's referenced `products` in ascending ID order (`FOR UPDATE`) and increment `stockQuantity` by `orderItem.quantity`.

---

## 6. Flyway Migration Plan

Schema creation and initial catalog seeding are managed via Flyway:
- `V1__init_schema.sql`: Creates all 7 tables, check constraints, unique constraints, foreign keys, and performance indexes.
- `V2__seed_categories_and_products.sql`: Seeds initial 4 categories (`Electronics`, `Apparel`, `Home & Living`, `Books`) and 6 INR-priced active sample products so the storefront is immediately testable after boot.
- Admin user bootstrap is handled securely at startup via `AdminBootstrapConfig` reading `APP_ADMIN_EMAIL` and `APP_ADMIN_PASSWORD` environment variables (never committing plain-text admin credentials into SQL files).
