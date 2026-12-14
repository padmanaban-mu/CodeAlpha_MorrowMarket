# UI/UX Plan & Screen Specifications

## 1. Brand Identity & Design System — Morrow Market

- **Product Name**: **Morrow Market**
- **Tagline**: *"Find your everyday, beautifully."*
- **Visual Direction**: Warm botanical editorial storefront and calm operational admin console built around natural linen surfaces, deep forest-green ink, muted sage accents, and terracotta calls-to-action.

### Approved Brand Tokens (Tailwind CSS & CSS Custom Properties)
- **Color Palette**:
  - Primary Background (`linen`): `#F2EEE4`
  - Primary Ink / Brand Dark (`forest`): `#243B2C`
  - Secondary Botanical Accent (`sage`): `#829078`
  - Highlight / Primary CTA Accent (`terracotta`): `#C4775A`
  - Elevated Card / Panel Surface (`sand`): `#E2D7C5`
  - Hairline Borders: `rgba(36, 59, 44, 0.14)` (`border-forest/15`)
  - Semantic Status Colors (calibrated to the Morrow Market palette):
    - Success / In Stock / Delivered: `#243B2C` on `#E2D7C5` / `#829078/20`
    - Warning / Low Stock / Pending: `#9A573D` on `#C4775A/15`
    - Danger / Out of Stock / Cancelled / Errors: `#9F3A2B` on `#C4775A/20`
- **Typography**:
  - Headings (`font-serif`): `'Cormorant Garamond', Georgia, serif`
  - Body & UI (`font-sans`): `'DM Sans', system-ui, sans-serif`, tabular numerals (`tabular-nums`) for INR (`₹`) prices, quantities, and order totals.
- **Layout Grid**: Centered max-width container (`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`).
- **Accessibility**: Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`), explicit `<label>` elements linked to inputs, visible focus rings (`focus-visible:ring-2 focus-visible:ring-terracotta`), WCAG AA contrast, and `alt` attributes on all product images with fallback placeholder handling.

---

## 2. Application Navigation & Route Architecture

```mermaid
flowchart TD
    Public["Public Layout (Navbar + Footer)"] --> Home["/ (Home Page)"]
    Public --> Products["/products (Product Listing)"]
    Public --> Detail["/products/:id (Product Details)"]
    Public --> Login["/login (Login)"]
    Public --> Register["/register (Register)"]

    Customer["ProtectedRoute (CUSTOMER)"] --> Cart["/cart (Shopping Cart)"]
    Customer --> Checkout["/checkout (Checkout & Inline Confirmation)"]
    Customer --> Account["/account (Profile & Saved Addresses)"]
    Customer --> Orders["/orders (Order History)"]
    Customer --> OrderDetail["/orders/:id (Order Details)"]

    Admin["ProtectedRoute (ADMIN) + AdminLayout"] --> AdminDash["/admin (Admin Dashboard)"]
    Admin --> AdminProd["/admin/products (Product Management)"]
    Admin --> AdminProdNew["/admin/products/new (Create Product)"]
    Admin --> AdminProdEdit["/admin/products/:id/edit (Edit Product)"]
    Admin --> AdminCat["/admin/categories (Category Management)"]
    Admin --> AdminInv["/admin/inventory (Inventory Management)"]
    Admin --> AdminOrders["/admin/orders (Order Management)"]
    Admin --> AdminOrderDetail["/admin/orders/:id (Admin Order Details)"]
```

### Persistent Storefront Header (`Navbar`)
- **Left**: Morrow Market SVG Wordmark & Emblem (`Morrow Market` -> `/`) + primary links (`Home` -> `/`, `Shop All` -> `/products`, `Orders` -> `/orders`).
- **Center (Desktop) / Collapsible (Mobile)**: Quick product search bar submitting to `/products?q=...`.
- **Right / Mobile Menu**:
  - If Guest: `Sign in` (`/login`) + `Bag` (`/cart`).
  - If `CUSTOMER`: Profile link (`fullName` -> `/account`), `Sign out`, and `Bag` button with live item count badge (`/cart`).
  - If `ADMIN`: Profile link (`fullName` -> `/admin`), `Sign out`, and `Bag`.

---

## 3. Implemented Screen Specifications

*(Implemented across 15 top-level React page modules covering all customer and admin routes; Order Confirmation renders inline on `/checkout` after order submission.)*

### 3.1 Home Page (`/`)
- **Purpose**: Welcome visitors, highlight featured categories, and showcase newest/available products.
- **Layout & Sections**:
  1. Compact Hero Banner: Clear headline, concise value proposition, primary CTA (`Browse All Products` -> `/products`), optional secondary link to featured category.
  2. Category Quick-Links Grid: Clickable category cards navigating to `/products?categorySlug=...`.
  3. Featured / Newest Products Grid: 4–8 latest active products (`ProductCard` grid: `1 col` mobile, `2 cols` sm, `4 cols` lg).
  4. Value Props Strip: Clear shipping threshold (`Free shipping over ₹999`), secure checkout, order tracking.

### 3.2 Product Listing Page (`/products`)
- **Purpose**: Full catalog discovery with search, filtering, sorting, and pagination.
- **Layout**:
  - Left Sidebar (Desktop) / Filter Drawer Toggle (Mobile):
    - Category selector (All + categories list)
    - Price range (`Min Price`, `Max Price` inputs + Apply)
    - `In Stock Only` checkbox
    - `Clear Filters` button
  - Main Content Area:
    - Top bar: Active search input (`debounced`), result count (`Showing X of Y products`), Sort dropdown (`Newest`, `Price: Low to High`, `Price: High to Low`, `Name: A–Z`).
    - Responsive `ProductCard` grid (image, category tag, title, formatted price, stock badge, quick `View Details` / `Add to Cart` button).
    - Bottom `Pagination` controls (`Previous`, page numbers, `Next`).
- **Edge/UX States**: Loading skeleton grid; friendly Empty State with `Reset Filters` button when zero matches.

### 3.3 Product Details Page (`/products/:id`)
- **Purpose**: Detailed inspection of a single product and adding desired quantity to cart.
- **Layout**:
  - Breadcrumb (`Home / Category / Product Name`).
  - Two-column desktop layout (`1 col` stacked on mobile):
    - Left: Large square product image container with error fallback.
    - Right: Category pill, Product Title, SKU label, prominent Unit Price, Stock Status Badge (`In Stock (N available)`, `Low Stock`, or `Out of Stock`), full product description.
  - Purchase Controls:
    - Quantity stepper (`-` / input / `+`) bounded between `1` and `stockQuantity`.
    - `Add to Cart` primary button (disabled when out of stock; if guest clicks, redirects to `/login?redirect=/products/:id`).
    - Inline feedback toast/link (`Added to cart — View Cart`) on success.
- **Edge/UX States**: `404` / Product Unavailable state with link back to `/products`.

### 3.4 Login Page (`/login`)
- **Purpose**: Authenticate existing Customers and Admins.
- **Layout**: Centered card (`max-w-md`), Email input, Password input (with show/hide toggle), inline validation errors, server error alert (`Invalid email or password`), Submit button with loading spinner, and link to `/register`.
- **Behavior**: Redirects `ADMIN` users to `/admin` (unless explicit `redirect` exists) and `CUSTOMER` users to `redirect` query param or `/`.

### 3.5 Registration Page (`/register`)
- **Purpose**: Register new `CUSTOMER` accounts.
- **Layout**: Centered card (`max-w-md`), Full Name input, Email input, Password input (with clear requirements hint: 8+ chars, upper, lower, digit), Confirm Password input (client-side match check), Submit button, and link to `/login`.
- **Behavior**: Auto-logs in on `201 Created` and redirects to `/` or pending `redirect` URL.

### 3.6 Shopping Cart Page (`/cart`)
- **Purpose**: Review cart contents, adjust quantities, remove items, and handle unavailable/low-stock items before checkout.
- **Layout**:
  - Two-column layout (`lg:grid-cols-12`: 8 cols item list, 4 cols order summary).
  - Item List (`CartItemRow`): Thumbnail, product name (link to details), unit price, quantity stepper (`PUT /api/v1/cart/items/{id}`), line total, `Remove` button.
  - **Unavailable Item Handling**: If an item has `available === false` (product deactivated or stock dropped below cart quantity), render an amber/rose warning banner inside the row showing `availabilityMessage` (e.g., `"Only 2 left in stock"` or `"This product is no longer available"`) and disable `Proceed to Checkout` until the customer updates quantity or removes the item.
  - Order Summary Card: Subtotal, Estimated Shipping (`Free` over `₹999.00` or `₹49.00`), Estimated Total, `Proceed to Checkout` CTA, `Continue Shopping` link.
- **Edge/UX States**: Empty Cart screen with CTA `Browse Products`.

### 3.7 Checkout Page (`/checkout`)
- **Purpose**: Collect/select shipping address, choose simulated payment method, review order summary, and place order.
- **Guard**: Redirects to `/cart` if cart is empty or contains unavailable items.
- **Layout**:
  - Left Column (Steps/Sections):
    1. **Shipping Address**: Radio list of saved addresses (pre-selecting default) + option `"Use a new shipping address"` showing validated address form (`recipientName`, `phone`, `streetLine1`, `streetLine2`, `city`, `state`, `postalCode`, `country`, plus `"Save this address for future orders"` checkbox).
    2. **Payment Method**: Radio selection (`Simulated Credit/Debit Card` or `Cash on Delivery`) with clear notice that no real card details are charged.
    3. **Delivery Notes** (optional textarea).
  - Right Column: Read-only Order Review (items, quantities, prices, subtotal, shipping, total) + `Place Order` submit button with double-submit lock (`isSubmitting`).

### 3.8 Order Confirmation Page (`/orders/:id/confirmation`)
- **Purpose**: Confirm successful order placement immediately after checkout.
- **Layout**: Centered confirmation card with green checkmark icon, Order Number (`ORD-...`), Order Date, Payment Method/Status, Shipping Address summary, itemized receipt, and dual actions: `View Order Details` (`/orders/:id`) and `Continue Shopping` (`/products`).

### 3.9 Customer Order History Page (`/orders`)
- **Purpose**: Display all past and active orders placed by the logged-in customer.
- **Layout**:
  - Responsive list/table showing Order Number, Date, Item Count, Total Amount, Payment Status, `OrderStatusBadge`, and `View Details` link (`/orders/:id`).
  - Pagination controls at bottom.
- **Edge/UX States**: Empty state (`"You haven't placed any orders yet"`) with `Start Shopping` button.

### 3.10 Order Details Page (`/orders/:id`)
- **Purpose**: Show complete receipt and lifecycle status for a specific customer order.
- **Layout**:
  - Header: Order Number, placed timestamp, `OrderStatusBadge`, and `Cancel Order` button (visible and enabled **only** when `status === 'PENDING'`, backed by a `ConfirmModal`).
  - Visual Status Stepper (`PENDING -> CONFIRMED -> PROCESSING -> SHIPPED -> DELIVERED`, or `CANCELLED` banner).
  - Two-column info cards: Shipping Address snapshot & Payment/Order Summary.
  - Line Items table: Product Name (snapshot), SKU, Unit Price, Quantity, Line Total.

### 3.11 Admin Dashboard (`/admin`)
- **Purpose**: Operational overview of store revenue, orders, inventory health, and customer count.
- **Layout (`AdminLayout` with left sidebar / mobile top nav: `Dashboard`, `Products`, `Orders`, `Back to Storefront`)**:
  - 4–5 KPI Summary Cards: Total Revenue, Total Orders, Pending Orders (highlighted), Active Products, Low-Stock Alerts (`<= 5` units), Total Customers.
  - Order Status Breakdown bar/badges (`PENDING`, `CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`).
  - Recent Orders table linking directly to order management / detail modal.

### 3.12 Admin Product Management (`/admin/products`)
- **Purpose**: Full CRUD management of catalog products and availability.
- **Layout**:
  - Toolbar: Search by name/SKU, Category filter, Active/Inactive filter, Low-stock filter, `+ Add Product` button.
  - Data Table: Thumbnail + Name + SKU, Category, Price, Stock Quantity (highlighted if `<= 5` or `0`), Availability Toggle switch (`PATCH /api/v1/admin/products/{id}/availability`), Edit button, Delete button (triggers `ConfirmModal` -> soft delete).
  - Create / Edit Product Modal (or drawer): Validated form for `name`, `sku`, `categoryId`, `price`, `stockQuantity`, `imageUrl` (with live thumbnail preview), `description`, and `active` checkbox.

### 3.13 Admin Order Management (`/admin/orders`)
- **Purpose**: Review all customer orders, inspect line items/shipping details, and advance order statuses.
- **Layout**:
  - Filter Bar: Search by Order Number or Customer Name/Email, Status tabs/dropdown (`All`, `PENDING`, `CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`).
  - Orders Table: Order Number, Customer (`fullName` + `email`), Date, Total, Payment Status, Current Status badge, Action (`Update Status` dropdown restricted strictly to valid next transitions + `View Details` modal/drawer).
  - Order Detail Modal: Displays full shipping address snapshot, customer notes, itemized products, and status update control (with confirmation when choosing `CANCELLED` since it restores stock).

---

## 4. Responsive Design & Component Reuse Standards

| Viewport | Breakpoint | Catalog Grid | Cart / Checkout | Admin Tables |
|---|---|---|---|---|
| Mobile | `< 640px` | 1 column; filter drawer | Stacked summary below items | Horizontal scroll container or stacked cards |
| Tablet | `640px – 1023px` | 2 columns | Stacked or compact 2-col | Compact table with key columns |
| Desktop | `>= 1024px` | 3–4 columns + persistent filter sidebar | 8/4 split columns | Full sidebar layout + data tables |
