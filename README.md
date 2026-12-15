# Morrow Market

> **Find your everyday, beautifully.**

**CodeAlpha Full-Stack Development Internship — Task 1: Simple E-commerce Store**

**Morrow Market** is the full-stack e-commerce web application built for the CodeAlpha *Simple E-commerce Store* assignment (Task 1). It implements every required storefront, customer account, transactional checkout, and administrative management capability using **React, TypeScript, Tailwind CSS, Spring Boot, Spring Security, Spring Data JPA, Flyway, and PostgreSQL 16**.

---

## Key Features

- **Product Catalog, Search, Filtering & Sorting**: Paginated storefront listing (`/products`) with keyword search (`name`, `description`, `SKU`), category filtering (`categoryId` / `categorySlug`), price range filtering (`minPrice` / `maxPrice`), stock availability filtering (`inStockOnly`), and sorting (`newest`, `price_asc`, `price_desc`, `name_asc`), with INR (`₹`) currency formatting and local hero photography (`frontend/public/images/hero-everyday-living.jpg`).
- **Product Details**: Dedicated detail page (`/products/:id`) showing product description, category, SKU, live stock count, quantity selector, and authenticated add-to-cart action.
- **Customer Registration & Authentication**: Customer registration and sign-in (`/register`, `/login`) with `BCryptPasswordEncoder(10)` password hashing, stateless HS256 JWT authentication, persistent session hydration (`GET /api/v1/auth/me`), safe internal return-URL redirect preservation, and strict `CUSTOMER` vs `ADMIN` role separation.
- **Shopping Cart**: Server-persisted cart (`/cart`) backed by PostgreSQL with stock checks, unavailable/out-of-stock item flagging, quantity updates, and item removal.
- **Checkout & Order Processing**: Atomic `@Transactional` checkout (`/checkout`) supporting saved addresses (the `/checkout` UI saves new/edited addresses via `/api/v1/addresses` before submitting `addressId`, while the `POST /api/v1/orders` API also accepts inline `shippingAddress` payloads with optional `saveAddress`), INR shipping calculation (free shipping at or above `₹999.00`, flat `₹49.00` below `₹999.00`), `SIMULATED_CARD` and `CASH_ON_DELIVERY` payment methods, and pessimistic row locking (`PESSIMISTIC_WRITE` / `FOR UPDATE`) to prevent overselling and duplicate submissions.
- **Customer Account & Address Management**: Profile overview and saved delivery address CRUD (`/account`) enforcing single-default-address consistency.
- **Order History & Cancellation**: Paginated customer order history (`/orders`) and immutable purchase-time receipt snapshots (`/orders/:id` preserving product name, SKU, unit price, quantity, and shipping address), plus customer cancellation for `PENDING` orders with single stock restoration and `PAID → REFUNDED` payment status transition for `SIMULATED_CARD`.
- **Admin Console**: Role-protected `/admin` workspace featuring database-derived dashboard metrics (`/admin`), product CRUD, availability toggles, and soft deletion (`/admin/products`), category CRUD (`/admin/categories`), inventory inspection and stock adjustments (`/admin/inventory`), and state-machine order progression (`PENDING → CONFIRMED → PROCESSING → SHIPPED → DELIVERED`, with `CANCELLED` permitted from `PENDING`, `CONFIRMED`, or `PROCESSING`) (`/admin/orders`).

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18 (`18.3.1`), TypeScript (`5.6.3`), Vite (`6.0.7`), Tailwind CSS (`3.4.17`), React Router DOM (`6.28.1`), Axios (`1.7.9`), Lucide React (`0.468.0`) |
| **Backend** | Java 21, Spring Boot `3.4.5`, Spring Security, Spring Data JPA (Hibernate), Spring Boot Actuator, JJWT (`0.12.6`), Jakarta Validation |
| **Database & Migrations** | PostgreSQL 16 (`postgres:16-alpine`), Flyway (`flyway-core`, `flyway-database-postgresql`) with `V1__init_schema.sql` & `V2__seed_categories_and_products.sql`, `hibernate.ddl-auto=validate` |
| **Testing** | Backend: JUnit 5, Mockito, Spring MockMvc, Spring Security Test, H2 (`MODE=PostgreSQL` test profile)<br>Frontend: Vitest (`2.1.8`), React Testing Library (`16.1.0`), `@testing-library/jest-dom` (`6.6.3`), jsdom (`25.0.1`) |
| **Tooling** | Apache Maven 3.9+, Docker Desktop / Docker Compose, Node.js 20+ & npm, PostCSS, Autoprefixer |

---

## System Architecture Overview

```text
React + TypeScript SPA (frontend/)
   └── Axios Bearer JWT (/api/v1/**)
          │
          ▼
Spring Boot REST API (backend/)
   ├── SecurityConfig + JwtAuthenticationFilter (STATELESS RBAC)
   ├── Controllers (Auth, Category, Product, Cart, Address, Order, Admin*)
   ├── Services (@Transactional, PESSIMISTIC_WRITE locking, BigDecimal INR math)
   └── Repositories (Spring Data JPA + Specifications)
          │
          ▼
PostgreSQL 16 (Flyway V1/V2, hibernate.ddl-auto=validate)
```

---

## Repository Structure

```text
.
├── .env.example                           # Root environment template for Docker Compose & backend reference
├── .gitignore                             # Excludes .env, .env.*, build outputs, and dependencies
├── docker-compose.yml                     # PostgreSQL 16 service configuration (codealpha-ecommerce-postgres)
├── README.md
├── backend/
│   ├── .env.example                       # Backend-only environment variable template
│   ├── pom.xml                            # Maven build configuration (Spring Boot 3.4.5, Java 21)
│   └── src/
│       ├── main/
│       │   ├── java/com/codealpha/ecommerce/
│       │   │   ├── EcommerceApplication.java
│       │   │   ├── config/                # Security, CORS, AppProperties, AdminBootstrapConfig
│       │   │   ├── controller/            # Customer & admin REST controllers (/api/v1/**)
│       │   │   ├── dto/                   # Validated request & response records
│       │   │   ├── entity/                # JPA entities & status/role/payment enums
│       │   │   ├── exception/             # GlobalExceptionHandler & typed exceptions
│       │   │   ├── repository/            # JPA repositories, locks, specifications
│       │   │   ├── security/              # JwtService, filter, UserDetails, handlers
│       │   │   ├── service/               # Transactional commerce & admin business logic
│       │   │   └── util/                  # SlugUtils, OrderNumberGenerator, ShippingCalculator
│       │   └── resources/
│       │       ├── application.yml
│       │       ├── application-dev.yml
│       │       ├── application-prod.yml
│       │       └── db/migration/
│       │           ├── V1__init_schema.sql
│       │           └── V2__seed_categories_and_products.sql
│       └── test/
│           ├── java/com/codealpha/ecommerce/
│           │   ├── integration/           # Auth, Catalog, CommerceFlow, Admin integration tests
│           │   └── unit/                  # AuthService, CorsConfig, JwtService, ShippingCalculator tests
│           └── resources/
│               └── application-test.yml   # H2 MODE=PostgreSQL test profile
├── frontend/
│   ├── .env.example                       # Frontend Vite API base URL template
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── tsconfig.json
│   ├── tsconfig.app.json
│   ├── tsconfig.node.json
│   ├── vite.config.ts
│   ├── vitest.config.ts
│   ├── public/
│   │   ├── favicon.svg
│   │   └── images/hero-everyday-living.jpg
│   └── src/
│       ├── App.tsx
│       ├── main.tsx
│       ├── index.css
│       ├── components/                    # Brand, layout, common, products, checkout, admin, routes
│       ├── context/                       # AuthContext, CartContext, MainLandmarkContext
│       ├── pages/                         # Customer & admin route pages
│       ├── services/                      # Axios client & API service modules
│       ├── types/                         # TypeScript DTO interfaces
│       ├── utils/                         # INR currency, order formatting, safe redirect
│       └── __tests__/                     # Vitest component & integration test suites
└── docs/                                  # Requirements, architecture, schema, API, UI, roadmap, testing
```

---

## Prerequisites

- **Java 21 (JDK 21)**
- **Apache Maven 3.9+** (installed globally on `PATH`; `backend/` does not include a Maven wrapper)
- **Node.js 20+ & npm**
- **Docker Desktop with Docker Compose** (recommended for running PostgreSQL 16 via `docker-compose.yml`), **or a local PostgreSQL 16** installation

---

## Environment Setup

Understanding how each environment file works prevents common startup issues:

- **Docker Compose reads the root `.env` automatically** when run from the repository root (`POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT`).
- **Spring Boot does NOT automatically load `.env` or `backend/.env`** merely because the file exists on disk (`pom.xml` has no dotenv dependency). All backend environment variables (`SPRING_PROFILES_ACTIVE`, `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `APP_JWT_SECRET`, `APP_JWT_EXPIRATION_MS`, `APP_CORS_ALLOWED_ORIGINS`, `APP_ADMIN_*`) **must be exported into the shell/process environment** that starts the backend.
- **Spring profile default**: `backend/src/main/resources/application.yml` sets `spring.profiles.default: prod`. For local development, you must set `SPRING_PROFILES_ACTIVE=dev` in your backend process environment.
- **Frontend Vite environment (`frontend/.env`)**: Vite reads `frontend/.env` automatically when run from `frontend/`. In local development (`npm run dev`), `frontend/src/services/apiClient.ts` falls back to `http://localhost:8080/api/v1` if `VITE_API_BASE_URL` is unset, so `frontend/.env` is only needed locally if targeting a custom API host/port. For production builds (`npm run build`), `VITE_API_BASE_URL` **must** be set to a non-localhost URL (e.g., `https://<your-api-host>/api/v1`): `npm run build` itself will succeed without it, but `resolveApiBaseUrl()` in `apiClient.ts` validates the embedded value at **browser runtime** and throws an error when initializing the API client if it is missing or targets `localhost`/`127.0.0.1`/`[::1]`.
- **`backend/.env.example`** is provided as a reference template listing the backend-only variables; you do not need to duplicate secrets if you load from the root `.env`.
- **Never commit real `.env` files or secrets.** `.gitignore` excludes `.env` and `.env.*` while retaining `*.env.example` templates in Git.

### Environment Variable Reference (`.env.example` & Application Config)

| Variable | Purpose | Default / Local Development Value |
|---|---|---|
| `SPRING_PROFILES_ACTIVE` | Active Spring profile (`dev` or `prod`) | `dev` locally (`application.yml` defaults to `prod`) |
| `SERVER_PORT` | Backend HTTP server port (`application.yml`) | `8080` (optional; defaults to `8080`) |
| `POSTGRES_DB` | PostgreSQL database name for Docker Compose | `ecommerce_db` |
| `POSTGRES_USER` | PostgreSQL user for Docker Compose | `ecommerce_user` |
| `POSTGRES_PASSWORD` | PostgreSQL password (required by `docker-compose.yml`) | Set a strong local password |
| `POSTGRES_PORT` | Host port mapped to PostgreSQL `5432` | `5432` |
| `DB_URL` | JDBC connection URL for Spring Boot | `jdbc:postgresql://localhost:5432/ecommerce_db` |
| `DB_USERNAME` | Database username for Spring Boot | Matches `POSTGRES_USER` (defaults to `ecommerce_user`) |
| `DB_PASSWORD` | Database password for Spring Boot | Matches `POSTGRES_PASSWORD` |
| `APP_JWT_SECRET` | Base64-encoded HS256 signing key (≥ 32 bytes / 256 bits) | Generate randomly (see below) |
| `APP_JWT_EXPIRATION_MS` | JWT validity duration in milliseconds | `86400000` (24 hours; optional, defaults to `86400000`) |
| `APP_CORS_ALLOWED_ORIGINS` | Comma-separated allowed frontend origins | `http://localhost:5173` (default in `dev`; required non-local in `prod`) |
| `APP_LOW_STOCK_THRESHOLD` | Stock count at or below which products count as low stock (`application.yml`) | `5` (optional; defaults to `5`) |
| `APP_ADMIN_EMAIL` | Initial `ADMIN` account email (bootstrapped if absent) | e.g., `admin@codealpha-store.local` |
| `APP_ADMIN_PASSWORD` | Initial `ADMIN` account password (bootstrapped if absent) | Set a strong local password |
| `APP_ADMIN_FULL_NAME` | Initial `ADMIN` display name | `Store Administrator` (optional; defaults to `Store Administrator`) |
| `VITE_API_BASE_URL` | Frontend Vite API base URL (`frontend/.env.example`) | `http://localhost:8080/api/v1` in dev; non-localhost URL required at runtime for `prod` builds |

#### Generating `APP_JWT_SECRET`

- **Bash (Linux / macOS / Git Bash):**
  ```bash
  openssl rand -base64 32
  ```
- **Windows PowerShell:**
  ```powershell
  $bytes = New-Object byte[] 32
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  [Convert]::ToBase64String($bytes)
  ```

---

## Running the Project Locally

Follow these steps in order from a fresh clone.

### 1. Clone the repository

```bash
git clone https://github.com/padmanaban-mu/morrow-market.git
cd morrow-market
```

### 2. Configure the root `.env` file

Run from the **repository root**:

- **Windows PowerShell:**
  ```powershell
  Copy-Item .env.example .env
  ```
- **Bash:**
  ```bash
  cp .env.example .env
  ```

Open `.env` and replace all placeholder values (`POSTGRES_PASSWORD`, `DB_PASSWORD`, `APP_JWT_SECRET`, `APP_ADMIN_PASSWORD`), keeping `SPRING_PROFILES_ACTIVE=dev` and `APP_CORS_ALLOWED_ORIGINS=http://localhost:5173` for local development. Ensure `DB_USERNAME` and `DB_PASSWORD` match `POSTGRES_USER` and `POSTGRES_PASSWORD`.

### 3. Start PostgreSQL 16 via Docker Compose

Run from the **repository root** (Docker Compose reads `.env` automatically):

```bash
docker compose up -d postgres
```

To stop the container while preserving database data, or to completely reset the database:

```bash
# Stop and remove the container (preserves the postgres_data volume)
docker compose down
```

> [!WARNING]
> Running `docker compose down -v` removes the `postgres_data` volume and **permanently deletes all database records** (orders, users, addresses, carts, and catalog changes). On the next startup, Flyway will recreate the empty schema and re-apply `V2` seed data.

```bash
# Stop the container AND delete the postgres_data volume (destructive reset)
docker compose down -v
```

> **Alternative (Local PostgreSQL 16 without Docker):** Ensure a local PostgreSQL 16 server is running on port `5432`, then create the database user and database (making the user the database owner so Flyway can manage tables in the `public` schema under PostgreSQL 16):
>
> ```sql
> CREATE USER ecommerce_user WITH PASSWORD 'replace_with_your_local_password';
> CREATE DATABASE ecommerce_db OWNER ecommerce_user;
> ```
>
> Ensure `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` in `.env` match these values, then skip Step 4.

### 4. Wait for the database health check

Run from the **repository root** until the container status reports `healthy`:

```bash
docker compose ps
```

Or check the container health state directly:

```bash
docker inspect --format="{{.State.Health.Status}}" codealpha-ecommerce-postgres
```

### 5. Load backend environment variables into your terminal (Terminal 1)

Because Spring Boot does not read `.env` automatically, load `.env` into your **Terminal 1** process from the **repository root** before starting Maven. Both snippets below safely handle spaces in values (such as `APP_ADMIN_FULL_NAME=Store Administrator`) and `=` characters inside Base64 secrets (`APP_JWT_SECRET`):

- **Windows PowerShell (run from repository root):**
  ```powershell
  Get-Content .env | ForEach-Object {
      $line = $_.Trim()
      if ($line -and -not $line.StartsWith('#') -and $line.Contains('=')) {
          $name, $value = $line -split '=', 2
          $name = $name.Trim()
          $value = $value.Trim()
          if ($value.Length -ge 2 -and (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'")))) {
              $value = $value.Substring(1, $value.Length - 2)
          }
          [Environment]::SetEnvironmentVariable($name, $value, 'Process')
      }
  }
  ```
- **Bash (run from repository root):**
  ```bash
  while IFS='=' read -r key value || [ -n "$key" ]; do
    key="${key#"${key%%[![:space:]]*}"}"
    key="${key%"${key##*[![:space:]]}"}"
    [ -z "$key" ] || [[ "$key" == \#* ]] && continue
    value="${value%$'\r'}"
    value="${value#"${value%%[![:space:]]*}"}"
    if [[ ( "$value" == \"*\" && "$value" == *\" ) || ( "$value" == \'*\' && "$value" == *\' ) ]]; then
      value="${value:1:${#value}-2}"
    fi
    export "$key=$value"
  done < .env
  ```

### 6. Start the Spring Boot backend (Terminal 1)

In the **same Terminal 1** where you loaded `.env`, navigate to `backend/` and start the server:

```bash
cd backend
mvn spring-boot:run
```

- **Database migrations & seed data**: Flyway is enabled (`spring.flyway.enabled=true`, `hibernate.ddl-auto=validate`) and automatically executes `V1__init_schema.sql` (creating 7 tables: `users`, `categories`, `products`, `addresses`, `cart_items`, `orders`, and `order_items`) and `V2__seed_categories_and_products.sql` (seeding 4 categories — `Electronics`, `Apparel`, `Home & Living`, `Books` — and 6 sample INR-priced products) on startup.
- **Admin bootstrap**: On startup, `AdminBootstrapConfig` reads `APP_ADMIN_EMAIL`, `APP_ADMIN_PASSWORD`, and `APP_ADMIN_FULL_NAME` (defaulting to `Store Administrator`). If `APP_ADMIN_EMAIL` or `APP_ADMIN_PASSWORD` is unset/blank, bootstrap is skipped. If the normalized email already exists in `users`, bootstrap is also skipped—so changing `APP_ADMIN_PASSWORD` or `APP_ADMIN_FULL_NAME` later in `.env` does **not** update an existing admin account.

### 7. Configure frontend environment variables (if needed)

If your backend runs on the default `http://localhost:8080`, this step is optional because local development defaults to `http://localhost:8080/api/v1`. To target a custom backend URL or port, copy `frontend/.env.example` to `frontend/.env` and edit `VITE_API_BASE_URL`:

- **Windows PowerShell (from repository root):**
  ```powershell
  Copy-Item frontend/.env.example frontend/.env
  ```
- **Bash (from repository root):**
  ```bash
  cp frontend/.env.example frontend/.env
  ```

### 8. Install frontend dependencies (Terminal 2)

Open a **second terminal**, navigate to `frontend/`, and install npm packages:

```bash
cd frontend
npm install
```

### 9. Start the Vite development server (Terminal 2)

From `frontend/`:

```bash
npm run dev
```

### 10. Access the running application

- **Frontend (Storefront & Admin Console)**: `http://localhost:5173`
- **Backend API Base URL**: `http://localhost:8080/api/v1`
- **Backend Health Check**: `http://localhost:8080/actuator/health` (returns `{"status":"UP"}`)

---

## API Endpoints Overview

All REST endpoints under `/api/v1` accept and return JSON, with stateless Bearer JWT authentication (`Authorization: Bearer <token>`). See [REST API Specification](docs/api-specification.md) for full request/response schemas.

| Area | Endpoints | Access / Role |
|---|---|---|
| **Health** | `GET /actuator/health` | Public (`permitAll`) |
| **Authentication** | `POST /api/v1/auth/register`, `POST /api/v1/auth/login` | Public (`permitAll`) |
| **Session Profile** | `GET /api/v1/auth/me` | Authenticated (`CUSTOMER` or `ADMIN`) |
| **Categories** | `GET /api/v1/categories` | Public (`permitAll`) |
| **Products** | `GET /api/v1/products`, `GET /api/v1/products/{id}` | Public (`permitAll`) |
| **Shopping Cart** | `GET /api/v1/cart`, `POST /api/v1/cart/items`, `PUT /api/v1/cart/items/{itemId}`, `DELETE /api/v1/cart/items/{itemId}`, `DELETE /api/v1/cart` | `CUSTOMER` |
| **Addresses** | `GET /api/v1/addresses`, `POST /api/v1/addresses`, `PUT /api/v1/addresses/{id}`, `DELETE /api/v1/addresses/{id}` | `CUSTOMER` |
| **Customer Orders** | `POST /api/v1/orders`, `GET /api/v1/orders`, `GET /api/v1/orders/{id}`, `POST /api/v1/orders/{id}/cancel` | `CUSTOMER` |
| **Admin Dashboard** | `GET /api/v1/admin/dashboard` | `ADMIN` |
| **Admin Categories** | `GET /api/v1/admin/categories`, `POST /api/v1/admin/categories`, `PUT /api/v1/admin/categories/{id}`, `DELETE /api/v1/admin/categories/{id}` | `ADMIN` |
| **Admin Products** | `GET /api/v1/admin/products`, `POST /api/v1/admin/products`, `GET /api/v1/admin/products/{id}`, `PUT /api/v1/admin/products/{id}`, `PATCH /api/v1/admin/products/{id}/availability`, `DELETE /api/v1/admin/products/{id}` | `ADMIN` |
| **Admin Inventory** | `GET /api/v1/admin/inventory`, `PUT /api/v1/admin/products/{id}/stock` | `ADMIN` |
| **Admin Orders** | `GET /api/v1/admin/orders`, `GET /api/v1/admin/orders/{id}`, `PUT /api/v1/admin/orders/{id}/status` | `ADMIN` |

---

## Testing & Build Verification

### Backend Tests (`H2` `MODE=PostgreSQL` Test Profile)

Backend tests use `backend/src/test/resources/application-test.yml` (in-memory H2 in PostgreSQL compatibility mode with Flyway migrations enabled) and do not require an external `.env` or running Docker database.

From `backend/`:

```bash
mvn test
```

For full Maven lifecycle verification (compile, test, package, and verify):

```bash
mvn clean verify
```

### Frontend Tests, TypeScript Verification, Linting & Production Build

From `frontend/`:

1. **Run unit and component tests (Vitest + React Testing Library):**
   ```bash
   npm test
   ```
2. **Run TypeScript type-checking:**
   ```bash
   npx tsc -b
   ```
3. **Create a production build (`tsc -b && vite build`):**
   `npm run build` itself compiles with or without `VITE_API_BASE_URL`, but `resolveApiBaseUrl()` in `frontend/src/services/apiClient.ts` validates the embedded URL at **browser runtime** and throws if it is missing or targets `localhost`/`127.0.0.1`/`[::1]`. Set a non-localhost `VITE_API_BASE_URL` when building for deployment:
   - **Bash:**
     ```bash
     VITE_API_BASE_URL="https://<your-api-host>/api/v1" npm run build
     ```
   - **Windows PowerShell:**
     ```powershell
     $env:VITE_API_BASE_URL = "https://<your-api-host>/api/v1"
     npm run build
     Remove-Item Env:VITE_API_BASE_URL
     ```
4. **Preview the production bundle locally (`vite preview`):**
   ```bash
   npm run preview
   ```
   *(Serves `frontend/dist/`. Note that because production builds reject `localhost` API URLs at runtime, `npm run preview` must target a non-localhost backend URL.)*

> **Linting & Formatting**: Neither ESLint/Prettier (`frontend/package.json`) nor Checkstyle/Spotless (`backend/pom.xml`) is configured in this repository. Static verification relies on `npx tsc -b`, `mvn test`, and `npm test`.

### Backend Production Package Build

From `backend/`:

```bash
mvn clean package
```

*(Pass `-DskipTests` only if tests were already executed separately.)*

---

## Supporting Documentation

1. [Project Requirements & Scope Analysis](docs/project-requirements.md)
2. [System Architecture & Project Structure](docs/system-architecture.md)
3. [Database Design & Relational Schema](docs/database-design.md)
4. [REST API Specification](docs/api-specification.md)
5. [UI/UX & Frontend Design Plan](docs/ui-ux-plan.md)
6. [Development Roadmap & Implementation Phases](docs/development-roadmap.md)
7. [Testing Strategy & Verification Checklist](docs/testing-strategy.md)

---

## Known Limitations & Scope

- **Simulated payments only**: `SIMULATED_CARD` immediately records `paymentStatus = PAID` without a real payment gateway or card processing, and `CASH_ON_DELIVERY` records `PENDING` until an admin marks the order `DELIVERED`.
- **External image URLs only**: Product images accept optional `http://` or `https://` URLs (`ProductRequest`); there is no file upload or media storage service.
- **No email verification or password reset**: Authentication covers registration, login, and `/api/v1/auth/me` session hydration; there is no email delivery, forgot-password flow, or self-service profile editing.
- **INR-only storefront**: Currency is fixed to Indian Rupees (`INR` / `₹`) with static shipping rules (`₹999.00` free-shipping threshold, `₹49.00` flat fee) and no tax calculation.
- **Stateless JWT without refresh or revocation**: Tokens stored in `localStorage` remain valid until `APP_JWT_EXPIRATION_MS` expires; there is no refresh-token endpoint or server-side token blocklist.

---

## Security Notes

- **Never commit `.env` or any `.env.*` secret files to Git.** Only `.env.example` templates belong in version control.
- **JWT secret requirements**: `JwtService` requires `APP_JWT_SECRET` to be a valid Base64-encoded key decoding to at least 32 bytes (256 bits) for HS256 token signing.
- **Database credentials**: `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, and `POSTGRES_PASSWORD` are supplied exclusively via environment variables (`docker-compose.yml` fails fast if `POSTGRES_PASSWORD` is unset).
- **Admin bootstrap credentials**: `APP_ADMIN_EMAIL`, `APP_ADMIN_PASSWORD`, and `APP_ADMIN_FULL_NAME` are read from environment variables at startup (never stored in SQL migrations).
- **Password hashing**: Customer and bootstrapped admin passwords are hashed using `BCryptPasswordEncoder(10)`.
- **Production profile protections**: `application.yml` defaults to `prod` (`application-prod.yml`), which disables SQL logging (`show-sql: false`), requires an explicit `DB_URL`, prohibits wildcard (`*`) or `localhost`/`127.0.0.1` origins in `APP_CORS_ALLOWED_ORIGINS` (`CorsConfig`), and exposes only `/actuator/health` with `show-details: never`.
