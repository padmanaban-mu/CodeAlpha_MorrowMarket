# Morrow Market — System Architecture & Project Structure

## 1. High-Level Architecture Overview

**Morrow Market** follows a **decoupled three-tier client-server architecture**:

1. **Presentation Tier (SPA Frontend)**: Built with **React 18, TypeScript, and Tailwind CSS** (bundled via Vite). Runs in the user's browser and communicates exclusively with the backend over HTTPS/HTTP REST JSON APIs.
2. **Application Tier (REST API Backend)**: Built with **Java 21 and Spring Boot 3.4**, implementing a clean layered architecture, stateless **JWT authentication**, **Spring Security RBAC**, **Jakarta Bean Validation**, and **Spring Data JPA** transactional business logic.
3. **Data Tier (Relational Database)**: **PostgreSQL 16**, managed via versioned **Flyway** migrations (`hibernate.ddl-auto=validate`) for deterministic schema evolution and referential integrity.

```mermaid
flowchart LR
    User["Customer / Admin Browser"] -->|"HTTPS / UI Routing"| Frontend["React + TypeScript + Tailwind SPA"]
    Frontend -->|"REST JSON + Bearer JWT (/api/v1/**)"| SecurityFilter["Spring Security Filter Chain + JwtAuthFilter"]
    SecurityFilter -->|"Authenticated Principal + Role"| Controllers["REST Controllers (@RestController)"]
    Controllers -->|"Validated DTOs"| Services["Service Layer (@Service / @Transactional)"]
    Services -->|"JPA Entities & Specifications"| Repositories["Spring Data JPA Repositories"]
    Repositories -->|"JDBC / Connection Pool (HikariCP)"| DB[("PostgreSQL 16 Database")]
    Flyway["Flyway Migration Runner"] -->|"Schema & Seed Migrations"| DB
```

---

## 2. Technology Stack & Compatible Versions

| Layer | Technology | Recommended Stable Version | Purpose |
|---|---|---|---|
| **Frontend Core** | React + React DOM | `18.3.x` | Component-based SPA UI |
| **Frontend Language** | TypeScript | `5.6.x` | Static typing across API contracts, state, and UI |
| **Styling** | Tailwind CSS | `3.4.x` | Utility-first responsive styling |
| **Routing** | React Router DOM | `6.28.x` | Client-side routing and protected route guards |
| **HTTP Client** | Axios | `1.7.x` | Typed API calls, Bearer token injection, 401 handling |
| **Icons** | Lucide React | `0.460.x` | Crisp, lightweight SVG icons |
| **Build Tool** | Vite | `6.0.x` | Fast dev server and production bundle optimization |
| **Frontend Testing** | Vitest + React Testing Library | `2.1.x` / `16.x` | Component & hook unit tests |
| **Backend Runtime** | Java (LTS) | `21` | Modern LTS JVM with records, pattern matching |
| **Backend Framework** | Spring Boot | `3.4.x` | Auto-configuration, embedded Tomcat, Actuator |
| **Data Access** | Spring Data JPA (Hibernate 6.6) | Managed by Boot 3.4 | ORM, Repositories, JPA Specifications, Pessimistic Locking |
| **Security** | Spring Security | Managed by Boot 3.4 | Filter chain, BCrypt password hashing, `@PreAuthorize` |
| **JWT Library** | JJWT (`io.jsonwebtoken`) | `0.12.6` | HS256 JWT token signing and verification |
| **Schema Migrations** | Flyway Core + PostgreSQL Module | Managed by Boot 3.4 | Versioned SQL migrations and seed data |
| **Database** | PostgreSQL | `16.x` | Primary ACID-compliant relational datastore |
| **Build & Dependencies** | Apache Maven | `3.9.x` | Dependency management and build lifecycle |
| **Backend Testing** | JUnit 5, Mockito, MockMvc, H2 (`MODE=PostgreSQL` test profile) | Managed by Boot 3.4 | Unit, controller, security, concurrency, and full-stack H2-PostgreSQL integration tests *(live PostgreSQL 16 via Docker Compose / external DB)* |

---

## 3. Backend Layered Architecture

The backend follows a strict **unidirectional dependency flow**:
`Controller -> Service -> Repository -> Entity / Database`

```mermaid
flowchart TD
    C["Controller Layer (REST Endpoints, @Valid DTOs)"] --> S["Service Layer (Business Logic, @Transactional, State Machines)"]
    S --> R["Repository Layer (Spring Data JPA, Custom Queries, Locks)"]
    R --> E["Entity Layer (JPA @Entity, Relationships, Constraints)"]
    S --> M["Mapper / DTO Conversion"]
    EX["GlobalExceptionHandler (@RestControllerAdvice)"] -.->|"Intercepts Exceptions"| C
    SEC["Security Layer (JwtAuthenticationFilter, SecurityConfig)"] -.->|"Guards Requests"| C
```

### Layer Responsibilities

1. **Controller (`com.codealpha.ecommerce.controller`)**
   - Exposes versioned REST endpoints (`/api/v1/**`).
   - Validates incoming request payloads (`@Valid`) and query parameters.
   - Extracts authenticated user identity via `@AuthenticationPrincipal CustomUserDetails`.
   - Delegates all business logic to Services; returns standardized `ResponseEntity<T>` DTOs.
   - **Never** accesses repositories directly or exposes JPA entities in HTTP responses.
2. **Service (`com.codealpha.ecommerce.service`)**
   - Encapsulates business rules, authorization ownership checks, inventory locking, and price calculations.
   - Defines transaction boundaries (`@Transactional`, `@Transactional(readOnly = true)`).
   - Enforces order status state transitions and throws typed domain exceptions.
3. **Repository (`com.codealpha.ecommerce.repository`)**
   - Extends `JpaRepository` and `JpaSpecificationExecutor` for dynamic catalog/order filtering.
   - Defines explicit `@Lock(LockModeType.PESSIMISTIC_WRITE)` queries for inventory reservation during checkout and order cancellation.
4. **Entity (`com.codealpha.ecommerce.entity`)**
   - Models relational tables (`User`, `Category`, `Product`, `Address`, `CartItem`, `Order`, `OrderItem`) and enums (`Role`, `OrderStatus`, `PaymentMethod`, `PaymentStatus`).
   - Uses `BigDecimal` (`precision = 12, scale = 2`) for currency and `Instant` (`TIMESTAMPTZ`) for timestamps.
5. **DTO (`com.codealpha.ecommerce.dto`)**
   - Java `record` types partitioned into `request` and `response` packages.
   - Decouples API contracts from database schema evolution and prevents mass-assignment / over-posting vulnerabilities.
6. **Configuration & Security (`com.codealpha.ecommerce.config`, `com.codealpha.ecommerce.security`)**
   - `SecurityConfig`: Stateless session management (`SessionCreationPolicy.STATELESS`), CORS policy, BCrypt `PasswordEncoder`, public vs. authenticated vs. `ADMIN` route rules, `AuthenticationEntryPoint` (401), and `AccessDeniedHandler` (403).
   - `JwtService` & `JwtAuthenticationFilter`: Parses `Authorization: Bearer <token>`, validates signature/expiration, and populates `SecurityContextHolder`.
   - `AdminBootstrapConfig`: Optional `CommandLineRunner` that ensures the initial admin user exists from environment variables if not already seeded.
7. **Exception Handling (`com.codealpha.ecommerce.exception`)**
   - Domain exceptions: `ResourceNotFoundException` (404), `DuplicateResourceException` (409), `InsufficientStockException` (409), `InvalidOperationException` (400/409), `UnauthorizedAccessException` (403).
   - `GlobalExceptionHandler`: `@RestControllerAdvice` producing a uniform `ApiErrorResponse` JSON structure for validation errors, security errors, and business exceptions.

---

## 4. Frontend Modular Architecture

The React SPA uses a feature-clean structure separating UI rendering, state, routing, and API transport:

1. **Pages (`src/pages/`)**: Top-level route views (`HomePage`, `ProductListPage`, `ProductDetailsPage`, `LoginPage`, `RegisterPage`, `CartPage`, `CheckoutPage`, `AccountPage`, `OrdersPage`, `OrderDetailsPage`, `AdminDashboardPage`, `AdminProductsPage`, `AdminProductFormPage`, `AdminCategoriesPage`, `AdminInventoryPage`, `AdminOrdersPage`, `AdminOrderDetailsPage`).
2. **Components (`src/components/`)**:
   - `brand/`: `MorrowLogo`
   - `layout/`: `Navbar`, `Footer`, `AdminLayout`, `MainLayout`
   - `common/`: `LoadingScreen`, `Pagination`, `EmptyState`, `ErrorState`
   - `products/`: `ProductCard`, `ProductFilters`
   - `checkout/`: `AddressForm`
   - `admin/`: `AdminCategoryForm`, `AdminProductForm`, `AdminStockDialog`
   - `routes/`: `ProtectedRoute`
3. **Services / API Layer (`src/services/`)**:
   - `apiClient.ts`: Configured Axios instance with `VITE_API_BASE_URL`, request interceptor injecting `Authorization: Bearer <token>`, and response interceptor clearing expired sessions on `401` and dispatching `mm:unauthorized`.
   - Domain service modules: `authService.ts`, `productService.ts`, `categoryService.ts`, `cartService.ts`, `addressService.ts`, `orderService.ts`, `adminService.ts`.
4. **Context & State Management (`src/context/`)**:
   - `AuthContext`: Manages authenticated `user`, `isAuthenticated`, `isAdmin`, `authLoading`, `login()`, `register()`, `logout()`, hydrated from `localStorage` on app boot and verified via `/api/v1/auth/me`.
   - `CartContext`: Manages server-synced cart state (`cart`, `cartLoading`, `cartError`, `refreshCart`, `addToCart`, `updateItemQuantity`, `removeItem`, `clearCart`, `resetCartState`), syncing automatically for `CUSTOMER` sessions.
5. **Utilities (`src/utils/`)**: `formatCurrency.ts`, `orderFormatting.ts`, `safeRedirect.ts`.
6. **Types (`src/types/`)**: Strict TypeScript interfaces mirroring backend request/response DTOs (`User`, `Product`, `Category`, `CartResponse`, `OrderResponse`, `Address`, `AdminDashboardResponse`, `AdminInventoryResponse`, `AdminOrderDetailResponse`, `PagedResponse<T>`, `ApiErrorResponse`).

---

## 5. Frontend–Backend Communication & Auth Flow

```mermaid
sequenceDiagram
    participant U as User Browser
    participant FE as React SPA
    participant API as Spring Boot API
    participant DB as PostgreSQL

    U->>FE: Submit Login (email, password)
    FE->>API: POST /api/v1/auth/login
    API->>DB: SELECT user by email
    DB-->>API: User record (BCrypt hash, role)
    API->>API: Verify BCrypt & Sign JWT (userId, email, role)
    API-->>FE: 200 OK { accessToken, user }
    FE->>FE: Store token & update AuthContext
    FE->>API: GET /api/v1/cart (Authorization: Bearer <token>)
    API->>API: JwtAuthFilter validates token -> SecurityContext
    API->>DB: SELECT cart_items JOIN products WHERE user_id = ?
    DB-->>API: Cart items + current stock/price
    API-->>FE: 200 OK CartResponse
```

---

## 6. Security & Environment Configuration Architecture

All sensitive configuration is externalized via environment variables (`.env` excluded from Git via `.gitignore`; `.env.example` committed as template):

| Variable | Tier | Description |
|---|---|---|
| `DB_URL` | Backend | JDBC URL (`jdbc:postgresql://localhost:5432/ecommerce_db`) |
| `DB_USERNAME` | Backend | PostgreSQL username |
| `DB_PASSWORD` | Backend | PostgreSQL password |
| `APP_JWT_SECRET` | Backend | Base64-encoded 256-bit+ HMAC secret key |
| `APP_JWT_EXPIRATION_MS` | Backend | JWT validity duration (e.g., `86400000` for 24h) |
| `APP_CORS_ALLOWED_ORIGINS` | Backend | Comma-separated allowed frontend origins (e.g., `http://localhost:5173`) |
| `APP_ADMIN_EMAIL` | Backend | Initial admin email for bootstrap (required only if seeding admin) |
| `APP_ADMIN_PASSWORD` | Backend | Initial admin password for bootstrap (hashed via BCrypt; never stored plain-text) |
| `APP_ADMIN_FULL_NAME` | Backend | Optional display name for bootstrapped admin (defaults to `Store Administrator`) |
| `APP_LOW_STOCK_THRESHOLD` | Backend | Optional low-stock threshold for admin dashboard/inventory alerts (defaults to `5`) |
| `VITE_API_BASE_URL` | Frontend | Backend REST base URL (e.g., `http://localhost:8080/api/v1`) |

> **Currency Standard**: All monetary values are stored and transmitted in **INR (Indian Rupees, `₹`)** using `NUMERIC(12, 2)` / `BigDecimal` on the backend and formatted via `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })` on the frontend.

---

## 7. Complete Proposed Project Folder Structure

```text
E-commerce Store/
├── .gitignore
├── README.md
├── docker-compose.yml                      # Local PostgreSQL 16 service definition
├── docs/                                   # Phase 1 architecture & planning docs
│   ├── project-requirements.md
│   ├── system-architecture.md
│   ├── database-design.md
│   ├── api-specification.md
│   ├── ui-ux-plan.md
│   ├── development-roadmap.md
│   └── testing-strategy.md
│
├── backend/
│   ├── pom.xml
│   ├── mvnw
│   ├── mvnw.cmd
│   ├── .env.example
│   └── src/
│       ├── main/
│       │   ├── java/com/codealpha/ecommerce/
│       │   │   ├── EcommerceApplication.java
│       │   │   ├── config/
│       │   │   │   ├── SecurityConfig.java
│       │   │   │   ├── CorsConfig.java
│       │   │   │   └── AdminBootstrapConfig.java
│       │   │   ├── security/
│       │   │   │   ├── CustomUserDetails.java
│       │   │   │   ├── CustomUserDetailsService.java
│       │   │   │   ├── JwtService.java
│       │   │   │   ├── JwtAuthenticationFilter.java
│       │   │   │   ├── RestAuthenticationEntryPoint.java
│       │   │   │   └── RestAccessDeniedHandler.java
│       │   │   ├── entity/
│       │   │   │   ├── User.java
│       │   │   │   ├── Role.java
│       │   │   │   ├── Category.java
│       │   │   │   ├── Product.java
│       │   │   │   ├── Address.java
│       │   │   │   ├── CartItem.java
│       │   │   │   ├── Order.java
│       │   │   │   ├── OrderItem.java
│       │   │   │   ├── OrderStatus.java
│       │   │   │   ├── PaymentMethod.java
│       │   │   │   └── PaymentStatus.java
│       │   │   ├── repository/
│       │   │   │   ├── UserRepository.java
│       │   │   │   ├── CategoryRepository.java
│       │   │   │   ├── ProductRepository.java
│       │   │   │   ├── ProductSpecifications.java
│       │   │   │   ├── AddressRepository.java
│       │   │   │   ├── CartItemRepository.java
│       │   │   │   ├── OrderRepository.java
│       │   │   │   └── OrderSpecifications.java
│       │   │   ├── dto/
│       │   │   │   ├── request/ (RegisterRequest, LoginRequest, CategoryRequest, ProductRequest, ProductAvailabilityRequest, AddToCartRequest, UpdateCartItemRequest, AddressRequest, CheckoutRequest, UpdateOrderStatusRequest, UpdateStockRequest)
│       │   │   │   └── response/ (AuthResponse, UserResponse, CategoryResponse, ProductResponse, CartItemResponse, CartResponse, AddressResponse, OrderItemResponse, OrderResponse, AdminDashboardResponse, AdminInventoryResponse, InventoryItemResponse, AdminOrderSummaryResponse, AdminOrderDetailResponse, PagedResponse, ApiErrorResponse)
│       │   │   ├── service/ (AuthService, CategoryService, ProductService, CartService, AddressService, OrderService, ShippingCalculator, AdminDashboardService, AdminInventoryService, AdminOrderService)
│       │   │   ├── controller/ (AuthController, CategoryController, ProductController, CartController, AddressController, OrderController, AdminDashboardController, AdminCategoryController, AdminProductController, AdminInventoryController, AdminOrderController)
│       │   │   ├── exception/ (GlobalExceptionHandler, ResourceNotFoundException, DuplicateResourceException, ConflictException, InsufficientStockException, InvalidOperationException, UnauthorizedAccessException)
│       │   │   └── util/ (SlugUtils, OrderNumberGenerator)
│       │   └── resources/
│       │       ├── application.yml, application-dev.yml, application-prod.yml
│       │       └── db/migration/ (V1__init_schema.sql, V2__seed_categories_and_products.sql)
│       └── test/
│           ├── java/com/codealpha/ecommerce/
│           │   ├── unit/                   # Service & config unit tests (AuthServiceTest, CorsConfigTest, JwtServiceTest, ShippingCalculatorTest)
│           │   └── integration/            # Full MockMvc-to-DB integration tests (Auth, Catalog, CommerceFlow, Admin)
│           └── resources/
│               └── application-test.yml    # H2 JDBC with MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE
│
└── frontend/
    ├── package.json, tsconfig.json, tsconfig.app.json, vite.config.ts, vitest.config.ts, tailwind.config.js, postcss.config.js, index.html, .env.example
    └── src/
        ├── main.tsx, App.tsx, index.css
        ├── types/ (auth.ts, address.ts, product.ts, cart.ts, order.ts, admin.ts, api.ts)
        ├── services/ (apiClient.ts, authService.ts, categoryService.ts, productService.ts, cartService.ts, addressService.ts, orderService.ts, adminService.ts)
        ├── context/ (AuthContext.tsx, CartContext.tsx)
        ├── utils/ (formatCurrency.ts, orderFormatting.ts, safeRedirect.ts)
        ├── components/ (brand/, common/, layout/, routes/, products/, checkout/, admin/)
        ├── pages/ (HomePage, ProductListPage, ProductDetailsPage, LoginPage, RegisterPage, CartPage, CheckoutPage, AccountPage, OrdersPage, OrderDetailsPage, AdminDashboardPage, AdminProductsPage, AdminProductFormPage, AdminCategoriesPage, AdminInventoryPage, AdminOrdersPage, AdminOrderDetailsPage)
        └── __tests__/ (setup.ts + 13 test suites)
```
