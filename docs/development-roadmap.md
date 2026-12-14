# Morrow Market — Development Roadmap & Implementation Phases

## Overview

Implementation is divided into clearly sequenced phases following Phase 1 (this architecture & planning blueprint). Phases 1–6 are complete; Phase 7 covers full-system integration QA and deployment readiness.

**Cross-Cutting Mandatory Standards**:
- Application currency is **INR (`₹`)** formatted with `en-IN` and stored as `NUMERIC(12, 2)` / `BigDecimal`.
- Admin bootstrap credentials (`APP_ADMIN_EMAIL`, `APP_ADMIN_PASSWORD`) and JWT/DB secrets are supplied exclusively through environment variables.
- Authentication (`BCrypt` + stateless JWT) and RBAC (`CUSTOMER` / `ADMIN`) are enforced across filter chain and method security.
- Checkout, inventory deduction, and order cancellation run inside `@Transactional` boundaries with row-level pessimistic locking (`FOR UPDATE`).
- Every phase completion report must include actual commands executed and observed test results.

```mermaid
flowchart LR
    P1["Phase 1: Planning & Docs (Done)"] --> P2["Phase 2: Infra, DB & Auth Foundation (Done)"]
    P2 --> P3["Phase 3: Backend Core Commerce APIs (Done)"]
    P3 --> P4["Phase 4: Backend Admin & Integration Tests (Done)"]
    P4 --> P5["Phase 5: Customer Frontend Stages A-F (Done)"]
    P5 --> P6["Phase 6: Admin Frontend Stages G-K (Done)"]
    P6 --> P7["Phase 7: E2E QA & Deployment Readiness (In Audit)"]
```

---

## Phase 1: Analysis, Architecture & Planning *(Current Phase — Documentation Only)*
- **Objective**: Establish complete requirements, database schema, REST API contracts, UI/UX plan, testing strategy, and implementation sequence.
- **Deliverables**: All 7 documents in `docs/`.
- **Acceptance Criteria**: All 6 official CodeAlpha requirements mapped; zero contradictions across schema, API, and UI specifications.

---

## Phase 2: Repository Setup, Database Schema & Authentication Foundation
- **Objective**: Initialize backend Maven project, PostgreSQL environment, Flyway schema migrations, core JPA entities, exception handling, and JWT security.
- **Features to Implement**:
  - Git repository initialization with root `.gitignore` and `docker-compose.yml` (PostgreSQL 16).
  - Spring Boot 3.4 Maven setup (`pom.xml`, profiles `application.yml`, `application-dev.yml`, `application-prod.yml`).
  - Flyway migrations `V1__init_schema.sql` (all 7 tables, constraints, indexes) and `V2__seed_categories_and_products.sql`.
  - All JPA entities and enums (`User`, `Role`, `Category`, `Product`, `Address`, `CartItem`, `Order`, `OrderItem`, `OrderStatus`, `PaymentMethod`, `PaymentStatus`).
  - Centralized `GlobalExceptionHandler` + custom domain exceptions.
  - Spring Security + `JwtService` + `JwtAuthenticationFilter` + `AuthController` (`/register`, `/login`, `/me`) + `AdminBootstrapConfig`.
- **Expected Modules/Files**: `docker-compose.yml`, `backend/pom.xml`, `db/migration/*`, `entity/*`, `repository/*`, `security/*`, `config/*`, `exception/*`, `AuthService`, `AuthController`.
- **Dependencies**: Phase 1 approved; Java 21, Maven, Docker/PostgreSQL installed locally.
- **Implementation Sequence**:
  1. Create root `.gitignore` & `docker-compose.yml`.
  2. Initialize Spring Boot project and configure Flyway + PostgreSQL connection via env vars.
  3. Author `V1__init_schema.sql` & `V2__seed_categories_and_products.sql` and verify migration startup.
  4. Implement JPA entities & repositories with `hibernate.ddl-auto=validate`.
  5. Implement `GlobalExceptionHandler` and security/JWT components.
  6. Implement `AuthService`, `AuthController`, and `AdminBootstrapConfig`.
- **Acceptance Criteria**:
  - Application starts cleanly against PostgreSQL with Flyway migrations applied and Hibernate validation passing.
  - Customer registration, login, `/auth/me`, BCrypt hashing, and JWT validation work end-to-end.
  - Admin bootstrap creates seeded admin when env vars are set.
- **Testing Requirements**: Unit tests for `AuthService` & `JwtService`; `MockMvc` tests for `/auth/register`, `/auth/login`, `/auth/me`, validation errors, and duplicate email `409`.

---

## Phase 3: Backend Core Commerce APIs (Catalog, Cart, Addresses & Orders)
- **Objective**: Build all customer-facing REST APIs including product search/filtering, persistent cart, saved addresses, and transactional order placement.
- **Features to Implement**:
  - Public Categories (`GET /api/v1/categories`) and Products (`GET /api/v1/products`, `GET /api/v1/products/{id}`) with JPA `Specification` filtering, search, sorting, and pagination.
  - Shopping Cart API (`/api/v1/cart/**`): get cart with live price/availability evaluation, add item, update quantity, remove item, clear cart.
  - Customer Saved Addresses API (`/api/v1/addresses/**`): list, create (with single-default enforcement), delete.
  - Transactional Order Service & Customer Order API (`/api/v1/orders/**`): checkout with pessimistic row locking (`FOR UPDATE`), stock deduction, snapshot persistence, order history, order details (ownership-checked), and `PENDING` order cancellation (with stock restoration).
- **Expected Modules/Files**: `CategoryService/Controller`, `ProductSpecifications`, `ProductService/Controller`, `CartService/Controller`, `AddressService/Controller`, `OrderService/Controller`, `OrderNumberGenerator`.
- **Dependencies**: Phase 2 completed and verified.
- **Implementation Sequence**:
  1. Implement `CategoryService` & `CategoryController`.
  2. Implement `ProductSpecifications`, `ProductService`, & `ProductController`.
  3. Implement `CartService` & `CartController` (including server-side shipping/subtotal & unavailability flagging).
  4. Implement `AddressService` & `AddressController`.
  5. Implement `OrderService` (checkout transaction + cancellation) & `OrderController`.
- **Acceptance Criteria**:
  - All public catalog filters, pagination, and sorting work accurately.
  - Cart rejects over-stock additions (`409`) and flags deactivated/under-stocked items.
  - Checkout atomically decrements inventory, snapshots order items & shipping address, and empties cart; failed checkout rolls back cleanly.
- **Testing Requirements**: Unit tests for `CartService` and `OrderService`; `MockMvc` authorization & ownership tests; H2 (`MODE=PostgreSQL`) integration tests verifying checkout transaction rollback and concurrent last-item purchase behavior (also verified against live PostgreSQL 16).

---

## Phase 4: Backend Admin APIs & Full Backend Test Suite
- **Objective**: Implement all admin management endpoints and harden backend test coverage.
- **Features to Implement**:
  - Admin Dashboard statistics (`GET /api/v1/admin/dashboard`).
  - Admin Category CRUD (`/api/v1/admin/categories/**`).
  - Admin Product CRUD, availability toggle, and soft-delete (`/api/v1/admin/products/**`).
  - Admin Order listing, detail view, and status state-machine updates with stock restoration on cancellation (`/api/v1/admin/orders/**`).
- **Expected Modules/Files**: `AdminDashboardService/Controller`, `AdminCategoryController`, `AdminProductController`, `AdminOrderController`, `OrderSpecifications`.
- **Dependencies**: Phase 3 completed.
- **Implementation Sequence**:
  1. Implement `AdminDashboardService` & `AdminDashboardController`.
  2. Extend `CategoryService`/`ProductService` with admin CRUD, availability toggle, and soft-delete + cart cleanup.
  3. Extend `OrderService` with admin query specs and strict status transition rules.
  4. Complete full unit, WebMvc security (`401`/`403`), and H2 (`MODE=PostgreSQL`) integration test suite (also verified against live PostgreSQL 16).
- **Acceptance Criteria**:
  - `CUSTOMER` receives `403 Forbidden` on every `/api/v1/admin/**` route.
  - Soft-deleted products vanish from public catalog and open carts while historical `order_items` remain intact.
  - `mvn test` and integration suite pass 100%.
- **Testing Requirements**: Complete execution of backend sections in `testing-strategy.md`.

---

## Phase 5: Frontend Foundation, Auth & Storefront Catalog
- **Objective**: Scaffold the React + TypeScript + Tailwind CSS SPA, implement API transport, authentication state, and public storefront screens.
- **Features to Implement**:
  - Vite + React 18 + TypeScript + Tailwind CSS project setup (`frontend/`).
  - TypeScript interfaces (`src/types/*`), Axios `apiClient` with JWT interceptor & 401 handler, domain services (`src/services/*`).
  - `AuthContext`, `CartContext`, `ToastContext`, `ProtectedRoute`, `AdminRoute`.
  - Shared `MainLayout` (`Navbar` with live cart badge & search, `Footer`).
  - Screens: Home Page (`/`), Product Listing Page (`/products` with filters, search, sort, pagination), Product Details Page (`/products/:id`), Login Page (`/login`), Registration Page (`/register`).
- **Expected Modules/Files**: `frontend/package.json`, `vite.config.ts`, `tailwind.config.js`, `src/services/*`, `src/context/*`, `src/components/layout/*`, `src/components/products/*`, `src/pages/HomePage.tsx`, `ProductListPage.tsx`, `ProductDetailsPage.tsx`, `LoginPage.tsx`, `RegisterPage.tsx`.
- **Dependencies**: Phase 3 backend APIs running locally.
- **Implementation Sequence**:
  1. Scaffold Vite React-TS app and configure Tailwind CSS + React Router.
  2. Build `types/`, `apiClient.ts`, and `authService`, `categoryService`, `productService`, `cartService`.
  3. Implement `AuthContext`, `CartContext`, `ToastContext`, and route guards.
  4. Build `Navbar`, `Footer`, and common UI components (`Button`, `Pagination`, `Spinner`, `EmptyState`).
  5. Implement Login, Register, Home, Product Listing, and Product Details pages.
- **Acceptance Criteria**:
  - Users can register, log in, stay authenticated across page reloads, browse/search/filter/sort products, view product details, and add items to cart.
  - Responsive layouts verified on mobile (`375px`) and desktop (`1280px`).
- **Testing Requirements**: Vitest + React Testing Library tests for `LoginPage`, `RegisterPage`, `ProductListPage` filter interactions, and `ProtectedRoute`/`AdminRoute` guards.

---

## Phase 6: Frontend Cart, Checkout, Customer Orders & Admin Console
- **Objective**: Complete the remaining customer purchase flow screens and the entire Admin management portal.
- **Features to Implement**:
  - Shopping Cart Page (`/cart`) with quantity steppers, item removal, unavailable-item alerts, and summary card.
  - Checkout Page (`/checkout`) with saved address selector, new address form, payment method selection, and order submission.
  - Order Confirmation (`/orders/:id/confirmation`), Order History (`/orders`), and Order Details (`/orders/:id` with status timeline & `PENDING` cancellation).
  - Admin Console (`AdminLayout` + `/admin` Dashboard, `/admin/products` CRUD/availability modal & table, `/admin/orders` filterable table & status update modal).
- **Expected Modules/Files**: `src/pages/CartPage.tsx`, `CheckoutPage.tsx`, `OrderConfirmationPage.tsx`, `OrderHistoryPage.tsx`, `OrderDetailsPage.tsx`, `src/pages/admin/*`, `src/components/cart/*`, `src/components/orders/*`, `src/components/admin/*`.
- **Dependencies**: Phase 4 backend Admin APIs + Phase 5 frontend foundation.
- **Implementation Sequence**:
  1. Implement `CartPage` and verify live unavailability warnings.
  2. Implement `CheckoutPage` and `OrderConfirmationPage`.
  3. Implement `OrderHistoryPage` and `OrderDetailsPage` (including `PENDING` cancel flow).
  4. Implement `AdminLayout`, `AdminDashboardPage`, `AdminProductsPage`, and `AdminOrdersPage`.
- **Acceptance Criteria**:
  - Full customer journey (`Register -> Browse -> Add to Cart -> Checkout -> Order History -> Cancel`) and full admin journey (`Login -> Create/Edit/Toggle/Delete Product -> View & Advance Order Status`) work smoothly against PostgreSQL.
- **Testing Requirements**: Component tests for `CartPage` (unavailable item disables checkout), `CheckoutPage` validation, and `AdminProductsPage` modal validation.

---

## Phase 7: End-to-End QA, Security Hardening & Deployment Preparation
- **Objective**: Execute full regression testing, verify production builds, ensure secrets hygiene, and finalize repository documentation.
- **Features to Implement**:
  - Execute every item in `docs/testing-strategy.md` against local/Docker production-like build.
  - Verify `mvn clean verify` and `npm run build` (`tsc -b && vite build`) pass with zero errors.
  - Configure root `README.md` with clear local setup, environment variable instructions (`.env.example`), database migration guide, and API overview.
  - Verify `.gitignore` excludes `.env`, `target/`, `node_modules/`, `dist/`.
  - Optional deployment blueprint: containerize backend/frontend or deploy backend + PostgreSQL (e.g., Render/Railway) and frontend (Vercel/Netlify) using environment variables.
- **Acceptance Criteria**:
  - All mandatory CodeAlpha features verified end-to-end.
  - Zero plain-text secrets in Git history; clean production builds for both tiers.
- **Testing Requirements**: Full checklist sign-off in `docs/testing-strategy.md`.
