# Morrow Market

> **Find your everyday, beautifully.**

A full-stack E-commerce web application built with **React, TypeScript, Tailwind CSS, Spring Boot, Spring Security, Spring Data JPA, Flyway, and PostgreSQL 16**. Developed for the CodeAlpha Full-Stack Development Internship across every mandatory requirement: catalog browsing, product details, user registration and authentication, persistent shopping cart, transactional checkout, order lifecycle management, and an administrative management console.

---

## Key Features

- **Product Catalog, Search & Filters**: Paginated storefront listing with keyword search (`name`, `description`, `SKU`), category filtering, price range filtering, stock availability filtering, and sorting (`newest`, `price_asc`, `price_desc`, `name_asc`), with INR (`₹`) pricing and local hero photography.
- **Customer Registration & Authentication**: Customer account registration (`BCrypt` password hashing), stateless JWT authentication, persistent session hydration (`GET /api/v1/auth/me`), safe return-URL redirect preservation, and strict `CUSTOMER` vs `ADMIN` role separation.
- **Shopping Cart & Checkout**: Server-persisted cart backed by PostgreSQL with stock checks, unavailable-item flagging, INR shipping logic (free shipping at or above `₹999.00`, flat `₹49.00` below `₹999.00`), saved shipping addresses, and atomic transactional checkout (`SIMULATED_CARD` and `CASH_ON_DELIVERY`) with pessimistic row locking (`FOR UPDATE`).
- **Order Management & Cancellation**: Customer order history and immutable purchase-time receipt snapshots (product name, SKU, unit price, quantity, shipping address), `PENDING` customer cancellation with single stock restoration and `SIMULATED_CARD` refund status transition.
- **Customer Account & Address Management**: Profile overview and saved delivery address CRUD (`/account`) enforcing single-default-address consistency.
- **Admin Console**: Dedicated `/admin` workspace featuring database-derived dashboard metrics (`/admin`), product CRUD, availability toggles & soft deletion (`/admin/products`), category CRUD (`/admin/categories`), inventory stock adjustments (`/admin/inventory`), and state-machine order progression (`PENDING → CONFIRMED → PROCESSING → SHIPPED → DELIVERED` or `CANCELLED`) (`/admin/orders`).

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router, Axios, Lucide React |
| **Backend** | Java 21, Spring Boot 3.4, Spring Security, Spring Data JPA (Hibernate 6.6), Spring Boot Actuator, JJWT (`0.12.6`), Jakarta Validation |
| **Database & Migrations** | PostgreSQL 16, Flyway (`V1__init_schema.sql`, `V2__seed_categories_and_products.sql`) |
| **Testing** | JUnit 5, Mockito, Spring MockMvc, H2 (`MODE=PostgreSQL` test profile) + PostgreSQL 16 verification; Vitest, React Testing Library |
| **Tooling** | Apache Maven, Docker Compose (`postgres:16-alpine`), npm |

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
├── .env.example                 # Root environment template (never commit .env)
├── .gitignore                   # Excludes .env, .env.*, build outputs, dependencies
├── docker-compose.yml           # PostgreSQL 16 service configuration
├── README.md
├── backend/
│   ├── .env.example             # Backend environment template
│   ├── pom.xml                  # Maven build configuration
│   └── src/
│       ├── main/
│       │   ├── java/com/codealpha/ecommerce/
│       │   │   ├── config/      # Security, CORS, properties, admin bootstrap
│       │   │   ├── controller/  # Customer & admin REST controllers (/api/v1/**)
│       │   │   ├── dto/         # Validated request & response records
│       │   │   ├── entity/      # JPA entities & status enums
│       │   │   ├── exception/   # GlobalExceptionHandler & typed exceptions
│       │   │   ├── repository/  # JPA repositories, locks, specifications
│       │   │   ├── security/    # JwtService, filter, UserDetails, handlers
│       │   │   ├── service/     # Transactional commerce & admin business logic
│       │   │   └── util/        # SlugUtils, OrderNumberGenerator
│       │   └── resources/
│       │       ├── application.yml
│       │       ├── application-dev.yml
│       │       ├── application-prod.yml
│       │       └── db/migration/
│       │           ├── V1__init_schema.sql
│       │           └── V2__seed_categories_and_products.sql
│       └── test/                # Unit & integration tests + application-test.yml
├── frontend/
│   ├── .env.example             # Frontend build/dev API URL template
│   ├── package.json
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   └── src/
│       ├── components/          # Brand, layout, common, products, checkout, admin, routes
│       ├── context/             # AuthContext, CartContext
│       ├── pages/               # Customer & admin route pages
│       ├── services/            # Axios client & API service modules
│       ├── types/               # TypeScript DTO interfaces
│       ├── utils/               # INR currency, order formatting, safe redirect
│       └── __tests__/           # Vitest component & integration test suites
└── docs/                        # Requirements, architecture, schema, API, UI, roadmap, testing
```

---

## Prerequisites

- **Java 21 (JDK 21)**
- **Apache Maven 3.9+**
- **Node.js 20+ & npm**
- **Docker Desktop / Docker Compose** (or a local **PostgreSQL 16** installation)

---

## Local Setup & Environment Variables

1. Copy the root environment template to `.env`:
   ```bash
   cp .env.example .env
   ```
   *(On Windows PowerShell: `Copy-Item .env.example .env`)*

2. Replace every placeholder value in `.env` with your local/unique values:
   - `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT`
   - `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` (must match `POSTGRES_USER` and `POSTGRES_PASSWORD`)
   - `APP_JWT_SECRET`: Base64-encoded random key of at least 32 bytes / 256 bits (for example, `openssl rand -base64 32`)
   - `APP_CORS_ALLOWED_ORIGINS`: Local frontend origin (`http://localhost:5173`)
   - `APP_ADMIN_EMAIL`, `APP_ADMIN_PASSWORD`, `APP_ADMIN_FULL_NAME`: Initial admin bootstrap credentials
   - `SPRING_PROFILES_ACTIVE=dev` for local development (`application.yml` defaults to `prod`)

3. Configure the frontend environment file when targeting a non-default backend URL:
   ```bash
   cp frontend/.env.example frontend/.env
   ```
   > **Production Note**: Production frontend builds (`npm run build`) require an explicit non-localhost `VITE_API_BASE_URL` (e.g., `https://<your-api-domain>/api/v1`) and will fail immediately if omitted. Production backend runs require `SPRING_PROFILES_ACTIVE=prod` and explicit non-localhost `APP_CORS_ALLOWED_ORIGINS`.

---

## Running Locally

### 1. Start PostgreSQL 16 via Docker Compose
```bash
docker compose up -d postgres
```
Wait until container `codealpha-ecommerce-postgres` reports `healthy`.

### 2. Start the Spring Boot Backend
Ensure the environment variables from `.env` are exported in your shell (including `SPRING_PROFILES_ACTIVE=dev` locally), then run:
```bash
cd backend
mvn spring-boot:run
```
- Flyway automatically executes `V1__init_schema.sql` and `V2__seed_categories_and_products.sql`.
- Backend runs on `http://localhost:8080` (`/actuator/health` reports `UP`).

### 3. Start the React Frontend
```bash
cd frontend
npm install
npm run dev
```
- Frontend dev server runs on `http://localhost:5173`.

---

## Testing & Build Verification

### Backend Tests (`H2` `MODE=PostgreSQL` Test Profile)
```bash
cd backend
mvn clean verify
```

### Frontend Unit Tests, Type Check & Production Build
```bash
cd frontend
npm test
npx tsc -b
VITE_API_BASE_URL="https://<your-api-host>/api/v1" npm run build
```
*(In local dev, `frontend/.env.example` points to `http://localhost:8080/api/v1`.)*

---

## Architecture & Planning Documentation

1. [Project Requirements & Scope Analysis](docs/project-requirements.md)
2. [System Architecture & Project Structure](docs/system-architecture.md)
3. [Database Design & Relational Schema](docs/database-design.md)
4. [REST API Specification](docs/api-specification.md)
5. [UI/UX & Frontend Design Plan](docs/ui-ux-plan.md)
6. [Development Roadmap & Implementation Phases](docs/development-roadmap.md)
7. [Testing Strategy & Verification Checklist](docs/testing-strategy.md)

---

## Security Notes

- **Never commit `.env` or any `.env.*` environment secret files to Git.** Only `.env.example` templates belong in version control.
- Database credentials, `APP_JWT_SECRET`, and initial admin credentials (`APP_ADMIN_*`) are injected strictly via environment variables; admin passwords are hashed using `BCryptPasswordEncoder(10)` at bootstrap.
- Production profiles disable SQL logging (`show-sql: false`), require non-localhost `APP_CORS_ALLOWED_ORIGINS` and explicit `DB_URL`, and expose only `/actuator/health` with `show-details: never`.
