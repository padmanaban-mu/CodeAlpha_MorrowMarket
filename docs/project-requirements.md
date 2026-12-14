# Project Requirements & Scope Analysis

## 1. Executive Summary

This document defines the functional, non-functional, security, and role-based requirements for **Morrow Market** (developed as the CodeAlpha Full-Stack E-Commerce Store). The objective is to deliver a production-quality, maintainable, end-to-end E-commerce web application built with **React + TypeScript + Tailwind CSS** on the frontend, **Java + Spring Boot + Spring Data JPA + Spring Security** on the backend, and **PostgreSQL** as the relational database.

---

## 2. Official CodeAlpha Mandatory Requirements Mapping

Every mandatory requirement specified in the CodeAlpha Full Stack Development internship assignment is implemented and mapped directly to system capabilities and deliverables:

| # | Official CodeAlpha Requirement | Implemented System Capability | Primary Backend Modules | Primary Frontend Screens |
|---|---|---|---|---|
| 1 | **Product listings** | Paginated catalog with category filtering, keyword search, price range filter, availability filter, and sorting | `ProductController`, `ProductService`, `CategoryController` | Home Page (`/`), Product Listing Page (`/products`) |
| 2 | **Shopping cart** | Server-persisted user cart supporting add, update quantity, remove, live subtotal/total calculation, and unavailability/stock validation | `CartController`, `CartService`, `CartItemRepository` | Shopping Cart Page (`/cart`), Header Cart Badge |
| 3 | **Product details page** | Dedicated product detail view showing full description, SKU, category, price, stock status, quantity selector, and add-to-cart action | `ProductController` (`GET /api/v1/products/{id}`) | Product Details Page (`/products/:id`) |
| 4 | **Order processing** | Transactional checkout with shipping address selection/creation, stock verification, atomic inventory deduction, inline confirmation, order history, cancellation, and admin status management | `OrderController`, `AdminOrderController`, `OrderService`, `AdminOrderService` | Checkout & Confirmation (`/checkout`), Order History (`/orders`), Order Details (`/orders/:id`), Admin Orders (`/admin/orders`, `/admin/orders/:id`) |
| 5 | **User registration and login** | Secure account registration (`CUSTOMER`), BCrypt password hashing, JWT authentication, role-based access control (`CUSTOMER`, `ADMIN`), protected routes | `AuthController`, `AuthService`, `JwtService`, `SecurityConfig` | Registration Page (`/register`), Login Page (`/login`), Account Page (`/account`) |
| 6 | **Database for storing products, users and orders** | Normalized PostgreSQL relational schema managed with Flyway migrations (`users`, `categories`, `products`, `addresses`, `cart_items`, `orders`, `order_items`) | JPA Entities, Repositories, Flyway SQL migrations | Persisted across all catalog, auth, cart, address, inventory, and order workflows |

---

## 3. Target User Roles & Permissions Matrix

The system defines two strictly separated roles: **`CUSTOMER`** and **`ADMIN`**, plus unauthenticated **`GUEST`** browsing capabilities.

| Capability | Guest (Unauthenticated) | Customer (`ROLE_CUSTOMER`) | Admin (`ROLE_ADMIN`) |
|---|---|---|---|
| Browse Home & Product Listings | Yes | Yes | Yes |
| Search, Filter & Sort Products | Yes | Yes | Yes |
| View Product Details | Yes | Yes | Yes |
| View Categories | Yes | Yes | Yes |
| Register Account (`CUSTOMER`) | Yes | N/A | N/A |
| Login & Logout | Yes | Yes | Yes |
| View/Update Own Profile & Saved Addresses | No | Yes (`/account` & `/api/v1/addresses/**`) | Basic profile summary via `/api/v1/auth/me` (customer address endpoints restricted to `ROLE_CUSTOMER`) |
| Manage Shopping Cart (Add/Update/Remove) | No (Prompted to login) | Yes (Own cart only) | No (Restricted to Customer flows) |
| Place Orders (Checkout) | No | Yes | No |
| View Own Order History & Order Details | No | Yes (Own orders only) | No |
| Cancel Own Pending Order | No | Yes (If `PENDING` only) | Yes (Via admin status rules) |
| Access Admin Dashboard & Sales Stats | No | No (`403 Forbidden`) | Yes |
| Create / Edit / Soft-Delete Products | No | No (`403 Forbidden`) | Yes |
| Toggle Product Availability & Stock | No | No (`403 Forbidden`) | Yes |
| Manage Inventory (`/admin/inventory`) | No | No (`403 Forbidden`) | Yes |
| Create / Edit / Delete Categories | No | No (`403 Forbidden`) | Yes |
| View All Customer Orders | No | No (`403 Forbidden`) | Yes |
| Update Customer Order Status | No | No (`403 Forbidden`) | Yes |

> **Design Note:** Admin accounts are provisioned via database seed / environment-configured bootstrap and cannot be self-registered through the public `/api/v1/auth/register` endpoint.

---

## 4. Detailed Functional Requirements by Module

### Module A: Authentication & Authorization
1. **User Registration (`CUSTOMER`)**:
   - Collect `fullName`, `email`, `password`.
   - Validate email format and uniqueness (case-insensitive normalized to lowercase).
   - Enforce password complexity (minimum 8 characters, at least 1 uppercase, 1 lowercase, 1 digit).
   - Hash password using BCrypt before storage; never store or log plain-text passwords.
   - Always assign `role = CUSTOMER` server-side (ignore any role field if sent by client).
2. **User Login**:
   - Authenticate via `email` and `password`.
   - Return signed JWT access token along with user profile summary (`id`, `fullName`, `email`, `role`).
   - Return generic `401 Unauthorized` message (`"Invalid email or password"`) without leaking whether the email exists.
3. **Role-Based Access Control (RBAC) & Protected Routes**:
   - Backend enforces authorization at filter-chain and method level (`@PreAuthorize`).
   - Frontend guards authenticated customer routes (`/cart`, `/checkout`, `/account`, `/orders`, `/orders/:id`) and admin routes (`/admin`, `/admin/products`, `/admin/products/new`, `/admin/products/:id/edit`, `/admin/categories`, `/admin/inventory`, `/admin/orders`, `/admin/orders/:id`) with redirect to `/login` when unauthenticated or an inline `"Access restricted"` notice when authenticated under the wrong role.

### Module B: Product Management & Catalog
1. **Product Browsing & Discovery**:
   - Public endpoints return only active, non-deleted products (`isActive = true` and `isDeleted = false`).
   - Support pagination (`page`, `size`), keyword search (`q` matching name, description, or SKU), category filter (`categoryId` or `categorySlug`), price range (`minPrice`, `maxPrice`), in-stock filter (`inStockOnly`), and sorting (`newest`, `price_asc`, `price_desc`, `name_asc`).
2. **Product Details**:
   - Display product image, name, SKU, category, description, unit price, availability status (`In Stock`, `Low Stock`, `Out of Stock`), and exact purchasable stock count.
3. **Admin Product & Category CRUD**:
   - Admin can view **all** products (including inactive and out-of-stock items, excluding hard-purged/deleted records or viewing soft-deleted status clearly).
   - Admin can create products with validated fields (`name`, `sku`, `categoryId`, `price > 0`, `stockQuantity >= 0`, `description`, `imageUrl`, `isActive`).
   - Admin can update product details, pricing, stock quantities, and toggle availability (`isActive`).
   - Deleting a product performs a **soft delete** (`isDeleted = true`, `isActive = false`) so existing historical order items retain referential integrity.

### Module C: Shopping Cart
1. **Cart Persistence**:
   - Stored in PostgreSQL (`cart_items`) keyed by `(user_id, product_id)` so cart state persists across sessions and devices.
2. **Cart Operations**:
   - Add item: validates product exists, is active, not deleted, and `requestedQty <= stockQuantity`. If item already exists in cart, increments quantity and re-validates against available stock.
   - Update quantity: sets exact quantity (`>= 1` and `<= stockQuantity`). Setting quantity to `0` or clicking remove deletes the line item.
   - Clear cart: removes all items for the authenticated user (also invoked automatically upon successful order creation).
3. **Price & Availability Calculation**:
   - Subtotal and item line totals are always calculated **server-side** using current database product prices (never trusting client-submitted prices).
   - If a product in the user's cart becomes inactive, deleted, or has `stockQuantity < cartItem.quantity`, the cart response flags `available = false` with an explicit `availabilityMessage` and prevents checkout until resolved.

### Module D: Order Management & Checkout
1. **Checkout & Order Creation**:
   - Authenticated customer selects an existing saved shipping address or enters a new shipping address (optionally saving it to `addresses`).
   - Payment method simulation: As an internship project without third-party payment gateway integration, checkout supports a simulated **Cash on Delivery / Simulated Card Checkout** selection (`paymentMethod`: `CASH_ON_DELIVERY` | `SIMULATED_CARD`) recorded on the order with `paymentStatus = PAID` (for simulated card) or `PENDING` (for COD).
   - Order creation runs in a single atomic database transaction:
     - Validates cart is non-empty.
     - Locks target product rows in deterministic ID order (`SELECT ... FOR UPDATE`) to prevent race conditions and deadlocks.
     - Re-verifies `isActive = true`, `isDeleted = false`, and `stockQuantity >= quantity` for every item.
     - Deducts `stockQuantity` for each product.
     - Snapshots `productName`, `productSku`, `unitPrice`, and shipping address fields onto `orders` and `order_items`.
     - Computes `subtotalAmount`, `shippingAmount` (e.g., flat rate `₹49.00` or free over `₹999.00`, configured cleanly in backend service), and `totalAmount`.
     - Clears user's `cart_items`.
2. **Order History & Details**:
   - Customers view a paginated list of their own orders sorted newest-first.
   - Customers view detailed breakdown for a specific order (ownership verified: `order.user.id == currentUser.id`).
   - Customers may cancel an order only while its status is `PENDING` (restoring inventory atomically).
3. **Admin Order Management**:
   - Admin views all orders with optional status filter and order number/customer search.
   - Admin updates order status along valid transitions:
     - `PENDING` → `CONFIRMED` | `CANCELLED`
     - `CONFIRMED` → `PROCESSING` | `CANCELLED`
     - `PROCESSING` → `SHIPPED` | `CANCELLED`
     - `SHIPPED` → `DELIVERED`
     - `DELIVERED` → *(terminal)*
     - `CANCELLED` → *(terminal)*
   - Transitioning to `CANCELLED` automatically restores product `stockQuantity` inside the same transaction.

### Module E: Admin Dashboard
1. **KPIs & Basic Sales/Order Statistics**:
   - Total Revenue (sum of `totalAmount` for non-cancelled orders).
   - Total Orders count & breakdown by status (`PENDING`, `CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`).
   - Total Active Products & Low-Stock Products count (`stockQuantity <= 5` or configurable threshold).
   - Total Registered Customers count.
   - Recent orders table for quick triage.

---

## 5. Mandatory Features vs. Optional Enhancements

To keep scope focused, reliable, and free of overengineering:

### Mandatory (In-Scope for Internship Delivery)
- User registration, login, BCrypt hashing, JWT auth, RBAC (`CUSTOMER`, `ADMIN`).
- Category & Product catalog with search, category/price/availability filters, sorting, and pagination.
- Product detail page with stock indicator and Add to Cart.
- Persistent database shopping cart with quantity validation and unavailability handling.
- Saved shipping addresses & transactional checkout with atomic stock deduction.
- Order confirmation, customer order history, order details, and pending order cancellation.
- Admin dashboard statistics, product CRUD + availability toggle, and order status management.
- Comprehensive validation, centralized exception handling, and unit/integration tests.

### Optional Post-MVP Enhancements (Explicitly Out of Phase 1-6 Critical Path)
- Guest `localStorage` cart merging into server cart upon login.
- Real payment gateway integration (Stripe / Razorpay) with webhooks.
- Email notifications (order confirmation, status updates) via SMTP.
- Product image binary upload to cloud object storage (S3/Cloudinary); MVP uses validated image URLs (with optional static asset fallback).
- Product reviews & ratings, wishlists, discount/promo codes, JWT refresh token rotation.

---

## 6. Non-Functional Requirements & Constraints

1. **Data Integrity & Consistency**:
   - Monetary values must use PostgreSQL `NUMERIC(12, 2)` and Java `BigDecimal`.
   - Checkout must prevent overselling under concurrent requests via pessimistic row locking.
   - Order history must remain immutable against subsequent product edits, price changes, product archival, or address deletion.
2. **Security**:
   - Zero plain-text passwords; zero hardcoded secrets or DB credentials in source control.
   - All configuration secrets injected via environment variables.
   - Strict CORS configuration allowing only the configured frontend origin.
   - Input validation via Jakarta Validation (`@Valid`) on all request DTOs.
3. **Performance & Usability**:
   - Catalog queries paginated (default `size = 12`, max `50`) to prevent unbounded responses.
   - Responsive UI working cleanly on mobile (`>= 360px`), tablet, and desktop viewports.
   - Clean, accessible UI following semantic HTML, keyboard navigation, and clear error feedback.
4. **Maintainability**:
   - Layered backend architecture; clean modular React + TypeScript frontend.
   - Schema changes tracked exclusively through versioned Flyway SQL migrations (`hibernate.ddl-auto=validate`).

---

## 7. Key Assumptions

1. **Currency & Pricing Rules**: Single currency (`INR` — Indian Rupees, `₹`) is used across the store. Shipping fee is deterministic: free shipping for orders with subtotal `>= ₹999.00`, otherwise flat `₹49.00` (configurable via application properties). Tax calculation is omitted (`₹0.00`) for internship scope simplicity.
2. **Product Images**: Admins supply a valid `http(s)` image URL when creating/editing products; the UI renders a clean placeholder image if an image fails to load.
3. **Cart Authentication**: Cart operations require an authenticated `CUSTOMER` session. Guests clicking "Add to Cart" are redirected to `/login` with a return URL.
4. **Admin Provisioning**: One default admin account is bootstrapped securely at startup via environment variables (`APP_ADMIN_EMAIL`, `APP_ADMIN_PASSWORD`) and hashed with BCrypt; no admin credentials are ever hardcoded in source control or Flyway SQL files.
5. **Payment Processing**: Checkout simulates payment confirmation (`CASH_ON_DELIVERY` or `SIMULATED_CARD`) without collecting real credit card numbers or PCI-regulated data.

---

## 8. Brand Identity Registry

### Current Repository — Morrow Market
- **Product Name**: **Morrow Market**
- **Tagline**: *"Find your everyday, beautifully."*
- **Palette**: `#F2EEE4` (background), `#243B2C` (forest green), `#829078` (sage), `#C4775A` (terracotta), `#E2D7C5` (surface)
- **Typography**: `Cormorant Garamond` (headings), `DM Sans` (body)

### Separate Future Project (Not Implemented in This Repository) — OrbitDesk
- **Product Name**: **OrbitDesk**
- **Tagline**: *"Make work move forward."*
- **Palette**: `#111A2B`, `#202D43`, `#F2F4F0`, `#B5E66D`, `#8292A9`
- **Typography**: `Space Grotesk` (headings), `Inter` (body)
- **Scope Boundary**: OrbitDesk is recorded strictly as a separate future product identity and must **not** be implemented inside the Morrow Market repository.
