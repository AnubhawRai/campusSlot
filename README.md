<<<<<<< HEAD
<<<<<<< HEAD
# CampusSlot Pro — Smart Campus Resource Booking & Conflict Detection Platform

CampusSlot Pro is a full-stack university resource management platform for discovering classrooms, computer labs, seminar halls, and meeting rooms, submitting bookings, preventing scheduling conflicts at the database level, and finding rooms via a guarded AI Smart Resource Advisor.

---

## Problem Statement

University campuses frequently experience:
1. **Double-booked rooms** when requests arrive concurrently or across spreadsheets.
2. **Slow discovery** of rooms matching capacity and equipment requirements (projectors, workstations, video conferencing).
3. **Opaque approval workflows** for shared labs and auditoriums.
4. **No visibility** into utilization rates, peak booking hours, or cancellation trends.

---

## Implemented Features

- **Role-Based Access Control (RBAC)**:
  - **Student**: Browse/search resources, inspect daily timetables, submit bookings, view history, cancel eligible bookings, and use the AI Advisor.
  - **Faculty**: All student capabilities plus faculty scheduling dashboard and academic lab/lecture workflows.
  - **Admin**: Create/edit/deactivate resources, approve/reject/cancel bookings, manage user roles and activation, view utilization analytics (Recharts), and inspect immutable audit logs.
- **Concurrency-Safe Conflict Detection**:
  - Half-open `[start_time, end_time)` overlap rule (`existing.start < requested.end AND existing.end > requested.start`) allows adjacent bookings (`10:00–11:00` and `11:00–12:00`) while blocking overlaps.
  - Combines transactional `SELECT ... FOR UPDATE` row locking with PostgreSQL's `EXCLUDE USING gist` constraint over `tstzrange(start_time, end_time, '[)') WHERE (status = 'CONFIRMED')`.
- **AI Smart Resource Advisor**:
  - Natural-language extraction via Gemini REST API (or deterministic rule-based fallback when no API key is set or quota fails).
  - Strict Zod schema validation, real PostgreSQL availability checks, deterministic scoring, and conflict-free alternative slot suggestions.
- **In-App Notifications & Audit Trail**:
  - Automatic notifications on booking creation, approval, rejection, and cancellation, plus an immutable `audit_logs` table for administrative actions.

---

## Technology Stack

- **Frontend**: React 18, Vite, Tailwind CSS v3, React Router v7, Axios, Recharts, Lucide Icons
- **Backend**: Node.js, Express.js, Zod, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, Helmet, CORS, `express-rate-limit`
- **Database**: MySQL 8.0 + Prisma ORM 6 (`InnoDB` row-level `FOR UPDATE` locking + `CHECK` constraints)
- **Authentication**: Password login + 6-digit **Login with OTP** (`otp_codes` table)
- **AI**: Gemini REST API with provider abstraction + deterministic rule-based fallback
- **Testing**: Vitest, Supertest, React Testing Library

---

## Architecture & Database Schema

- System architecture & request flow: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Full table definitions, GiST trade-offs, and 7 SQL query examples: [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md)
- OpenAPI 3.0.3 API specification: [docs/openapi.yaml](docs/openapi.yaml)
- Interview walkthrough & scaling guide: [docs/INTERVIEW_PREPARATION.md](docs/INTERVIEW_PREPARATION.md)

```text
React + Vite SPA (localhost:5173)
        │  REST JSON + Bearer JWT
        ▼
Express API (localhost:5000)
  ├── Helmet / CORS / Rate Limit / JWT + RBAC / Zod
  ├── Services (Auth, Resources, Bookings + FOR UPDATE, Analytics, Advisor)
  ├── AI Provider Abstraction (Gemini REST -> Zod -> Rule-Based Fallback)
  └── Prisma ORM ──► PostgreSQL 16 (GiST Exclusion Constraint + GIN Index)
```

---

## Local Setup & Installation

### 1. Prerequisites
- Node.js 20+ (verified on Node v24.19.0)
- PostgreSQL 15+ (via Docker Compose or local/managed PostgreSQL)

### 2. Environment Configuration
Copy `.env.example` to `.env` in the repository root (and optionally `backend/.env`):

```powershell
copy .env.example .env
```

Update `DATABASE_URL` and `JWT_SECRET` in `.env`. Leave `GEMINI_API_KEY` empty to run the AI Smart Resource Advisor using the deterministic rule-based fallback, or add a Gemini API key to enable LLM extraction.

### 3. Start MySQL 8.0 & Run Migrations + Seed
**Option A (Using your local MySQL 8.0 / MySQL Workbench):**
Run [backend/prisma/mysql_workbench_setup.sql](backend/prisma/mysql_workbench_setup.sql) once inside MySQL Workbench:
```sql
CREATE DATABASE IF NOT EXISTS `campusslot_pro` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'campusslot'@'localhost' IDENTIFIED BY 'campusslot_dev_password';
GRANT ALL PRIVILEGES ON `campusslot_pro`.* TO 'campusslot'@'localhost';
FLUSH PRIVILEGES;
```

**Option B (Docker):**
```powershell
docker compose up -d
```

Then run migrations and seed demo data:
```powershell
cd backend
npm.cmd install
npx prisma generate
npx prisma migrate deploy
npm.cmd run prisma:seed
```

```powershell
cd ../frontend
npm.cmd install
```

### 4. Start Backend & Frontend Dev Servers
> **Important:** Do **not** open `frontend/index.html` directly via `file://` or VS Code Live Server (`127.0.0.1:5500`). Vite must compile JSX and Tailwind CSS on `http://localhost:5173`.

**Terminal 1 (Backend API on port 5000):**
```powershell
cd backend
npm.cmd run dev
```

**Terminal 2 (Frontend Vite SPA on port 5173):**
```powershell
cd frontend
npm.cmd run dev
```

Open **`http://localhost:5173`** in your browser.

---

## Demo Credentials (Local Seed Data)

Password for all local seeded accounts: `CampusSlot@123`

| Role | Email | Capabilities |
|---|---|---|
| **Student** | `student@campusslot.edu` | Search rooms, AI Advisor, book & cancel slots |
| **Faculty** | `faculty@campusslot.edu` | Academic scheduling dashboard, search, AI Advisor, bookings |
| **Admin** | `admin@campusslot.edu` | Resource CRUD, approve/reject bookings, user roles, analytics & audit logs |

---

## Running Tests

### Backend Tests (`vitest` + `supertest`)
```powershell
cd backend
npm.cmd test
```
Covers health check, registration/login, RBAC enforcement, resource filtering, interval overlap vs adjacent slots, concurrent booking/approval race conditions, privacy rules, notifications, analytics, and AI extraction/fallback. *(Uses an in-memory Prisma test double so tests run fast without a live DB; run `node scripts/verifyPostgresConcurrency.js` against a live PostgreSQL database to verify the native `23P01` GiST exclusion constraint directly.)*

### Frontend Tests (`vitest` + React Testing Library) & Production Build
```powershell
cd frontend
npm.cmd test
npm.cmd run build
```

---

## Deployment Instructions (Vercel + Remote MySQL)

1. **Remote MySQL 8.0 Database (Aiven Free MySQL / Railway / TiDB Cloud)**:
   - Provision a managed **MySQL 8.0** database (Aiven for MySQL offers a free tier with native foreign keys and `CHECK` constraints).
   - Copy its connection string (`mysql://USER:PASSWORD@HOST:PORT/campusslot_pro?sslaccept=strict`).
   - Run schema migrations and seed data once from your local terminal against the remote URL:
     ```powershell
     cd backend
     $env:DATABASE_URL="mysql://USER:PASSWORD@HOST:PORT/campusslot_pro?sslaccept=strict"
     npx prisma migrate deploy
     npm.cmd run prisma:seed
     ```
2. **Backend on Vercel (Root Directory: `backend`)**:
   - Uses [backend/api/index.js](backend/api/index.js) + [backend/vercel.json](backend/vercel.json) and runs `prisma generate` automatically via `postinstall` / `vercel-build`.
   - Set **Environment Variables** in Vercel Backend Project Settings:
     - `DATABASE_URL`: your remote MySQL URL (never `localhost:3306`)
     - `NODE_ENV=production`
     - `JWT_SECRET`: strong random secret (`>= 32` characters, e.g. `openssl rand -hex 32`)
     - `FRONTEND_URL`: your deployed frontend domain (e.g. `https://campusslot-web.vercel.app`, comma-separated for multiple domains)
     - `ALLOW_VERCEL_PREVIEWS=false` (set `"true"` only if testing preview URLs)
     - `ALLOW_DEMO_OTP_PREVIEW=false` (set `"true"` only for portfolio demos without email delivery)
     - `GEMINI_API_KEY`: optional (leave empty to use deterministic rule-based fallback automatically)
3. **Frontend on Vercel (Root Directory: `frontend`)**:
   - Uses [frontend/vercel.json](frontend/vercel.json) for SPA client-side routing rewrites (`/(.*) -> /index.html`).
   - Build Command: `npm run build` | Output Directory: `dist`
   - Set **Environment Variable** in Vercel Frontend Project Settings:
     - `VITE_API_BASE_URL=https://<your-backend-project>.vercel.app/api`
   - Redeploy the frontend after adding `VITE_API_BASE_URL` so Vite embeds it into the production bundle.

---

## AI Architecture, Limitations & Known Trade-Offs

- **AI Guardrails**: Gemini only converts natural language into a Zod-validated JSON filter object; it never invents room names, availability, or confirmations.
- **Limitations**:
  - Alternative slot scanning uses UTC campus operating windows (`08:00–21:00 UTC`); multi-timezone campus support is a future enhancement.
  - Notifications poll every 30 seconds rather than using WebSockets/SSE.
  - Rate limiting uses Express in-memory storage (would move to Redis in multi-instance production).
- **Future Improvements**:
  - Recurring weekly semester bookings with conflict preview across all occurrences.
  - Email/calendar (`.ics`) invites on booking confirmation.
  - Redis-backed distributed rate limiting and refresh-token rotation.
=======
# campusSlot
>>>>>>> df72426a405debffc6823a5838fc875e21c6039b
=======
# campusSlot
>>>>>>> d2a7963dd21c11aa86204a20527126e4d4a8fad1
