# CampusSlot Pro — Interview Preparation Guide

This document prepares you to explain, defend, and walk through **CampusSlot Pro** in software engineering interviews using only verified details from the codebase.

---

## 1. Project Explanations

### 30-Second Pitch
> "CampusSlot Pro is a full-stack campus resource booking and conflict-detection platform built with React, Node.js/Express, and PostgreSQL/Prisma. It solves university double-bookings using half-open interval overlap checks combined with a PostgreSQL GiST exclusion constraint so concurrent requests can never double-book a room. It also includes an AI Smart Resource Advisor that translates natural-language room requests into validated structured queries, ranks verified available rooms deterministically, and suggests conflict-free alternative slots."

### 2-Minute Explanation
> "Universities struggle with double-booked classrooms, underutilized labs, and manual approval emails. In CampusSlot Pro, I built a role-based platform for Students, Faculty, and Administrators.
>
> On the backend, I structured Express into routes, Zod validators, controllers, and transactional services. The core engineering challenge is concurrency-safe booking: checking availability in application code alone creates a race condition if two users book simultaneously. To prevent that, each booking or approval runs inside a Prisma transaction that acquires a row-level `FOR UPDATE` lock on the parent resource row, verifies half-open interval overlap `[start_time, end_time)` so back-to-back slots like 10:00–11:00 and 11:00–12:00 remain valid, and is backed at the database layer by a PostgreSQL `EXCLUDE USING gist` constraint over `tstzrange(start_time, end_time, '[)') WHERE (status = 'CONFIRMED')`.
>
> For AI, rather than letting an LLM hallucinate availability or confirm bookings directly, I built a provider abstraction (`GeminiProvider` + a deterministic rule-based fallback). The LLM only extracts structured JSON requirements, Zod validates and strips unknown fields, PostgreSQL queries real availability, a deterministic scorer ranks matching rooms, and the user submits through the standard transactional booking API."

### 5-Minute Walkthrough (How to Structure It on a Whiteboard)
1. **Problem & Roles (45s)**: Student/Faculty discovery & requests vs Admin approvals, resource management, analytics, and audit logs.
2. **Database & Concurrency (90s)**: Walk through the 5 tables (`users`, `resources`, `bookings`, `notifications`, `audit_logs`), why `ON DELETE RESTRICT` protects historical integrity, and draw the TOCTOU race condition solved by `FOR UPDATE` + `EXCLUDE USING gist`.
3. **API & Security (60s)**: JWT auth with fresh DB active-status lookup, RBAC middleware (`requireRole`), public registration locked to `STUDENT`, Zod validation, Helmet/CORS/rate limiting, and ownership checks on `/api/bookings/:id`.
4. **AI Architecture (60s)**: Show the pipeline (`Prompt -> LLM/Fallback -> Zod -> SQL -> Deterministic Ranker -> Alternative Slot Scanner -> User -> Booking API`) and explain why AI never touches the `CONFIRMED` state directly.
5. **Testing & Trade-offs (45s)**: Mention automated backend + frontend tests (Vitest + Supertest + React Testing Library) and honest scaling bottlenecks.

---

## 2. Architecture Decisions

- **Why React + Vite + Express + PostgreSQL + Prisma?**
  - Simple, cohesive JavaScript stack across frontend and backend with zero unnecessary microservices.
  - PostgreSQL provides native range types (`tstzrange`), `btree_gist` exclusion constraints, `TEXT[]` arrays with GIN indexes for equipment filtering, and strong ACID transactions.
- **Why a relational database instead of NoSQL?**
  - Resource bookings have strict relational invariants (`user_id`, `resource_id`, `reviewed_by`), multi-table atomic transactions (booking + notification + audit log), and time-range exclusion constraints that relational SQL enforces natively.
- **Why separate frontend and backend?**
  - Decouples SPA deployment (Vercel) from API/DB scaling (Render/Railway), enforces a strict security boundary (JWT, RBAC, API keys stay server-side), and allows independent API testing with Supertest.
- **Why use an AI provider abstraction?**
  - [aiProvider.js](file:///c:/Users/raisu/OneDrive/Desktop/fullstack%20campus%20slot%20project/backend/src/services/ai/aiProvider.js) isolates `geminiProvider.js` behind a single function contract (`extractStructuredRequirements`). Swapping to OpenAI, Anthropic, or a local model only changes one provider file, while `ruleBasedFallback.js` ensures the app still works without an API key or during quota errors.

---

## 3. Database Deep Dive

- **Tables**:
  - `users`: Auth identity, `role` (`STUDENT | FACULTY | ADMIN`), `is_active`.
  - `resources`: Bookable rooms with `type`, `capacity > 0` check, `equipment TEXT[]`, `requires_approval`, `is_active`.
  - `bookings`: `[start_time, end_time)` reservations with `end_time > start_time` check, `expected_attendees > 0` check, and `status`.
  - `notifications`: In-app lifecycle notifications linked to `user_id` and `booking_id`.
  - `audit_logs`: Immutable `JSONB` trail of admin/booking actions.
- **Indexes**:
  - Composite B-tree `(resource_id, status, start_time, end_time)` for availability lookups.
  - GIN index on `resources.equipment` for fast array containment (`@>`).
  - GiST index backing `bookings_no_overlapping_confirmed` (`resource_id WITH =, tstzrange(start_time, end_time, '[)') WITH &&`).
- **Normalization**:
  - Follows 3NF: user/resource attributes are never duplicated into `bookings` (except FK references), avoiding update anomalies when a room's capacity or building changes.

---

## 4. Algorithms & Complexity

- **Interval Overlap Detection**:
  - Two half-open intervals `[A.start, A.end)` and `[B.start, B.end)` overlap iff:
    `A.start < B.end AND A.end > B.start`
  - **In-memory check (`intervalsOverlap`)**: $O(1)$ time and $O(1)$ space per pair; scanning $k$ candidate bookings for a resource takes $O(k)$ time.
  - **PostgreSQL GiST index**: Uses a balanced spatial/interval tree (R-tree-like structure) so overlap lookups and exclusion checks scale sub-linearly—typically $O(\log N + k)$ where $N$ is confirmed bookings for that resource and $k$ is the number of matches.
- **Alternative Slot Finder (`findAlternativeSlotsForResource`)**:
  - Scans 2 days × 12 operating hours ($24$ candidate slots, $O(1)$ bounded window) against $B$ confirmed bookings for that resource: $O(B)$ time where $B$ is only the bookings in that 2-day window.
- **Concurrent Request Handling**:
  1. Inside `prisma.$transaction`, `SELECT id FROM resources WHERE id = $1::uuid FOR UPDATE` serializes concurrent booking creations or approvals targeting the same room.
  2. Even if lock logic were bypassed or invoked from raw SQL, PostgreSQL's `bookings_no_overlapping_confirmed` constraint throws SQLSTATE `23P01` (`exclusion_violation`), which [errorHandler.js](file:///c:/Users/raisu/OneDrive/Desktop/fullstack%20campus%20slot%20project/backend/src/middleware/errorHandler.js) maps to HTTP `409 Conflict`.

---

## 5. AI Engineering & Guardrails

- **Natural Language -> Structured Data**:
  - `geminiProvider.js` sends only the user's room query and today's date (zero passwords, tokens, or personal emails) with `responseMimeType: "application/json"`.
  - `extractedRequirementsSchema` (`.strip()`) validates types and removes any unexpected fields like `isAvailable` or invented room names.
- **Why AI Never Directly Books**:
  - LLMs are probabilistic and cannot guarantee transactional consistency or database invariants. AI only populates recommendations; clicking **"Proceed to Book"** routes the user to `BookingFormPage`, which submits `POST /api/bookings` through normal validation and PostgreSQL locking.
- **Fallback & Evaluation**:
  - If `GEMINI_API_KEY` is missing, times out (`8s` abort signal), hits quota (`429`), or emits malformed JSON, `aiProvider.js` automatically runs `parseRuleBasedRequirements`.
  - Tested in [advisor.test.js](file:///c:/Users/raisu/OneDrive/Desktop/fullstack%20campus%20slot%20project/backend/tests/advisor.test.js) against scenarios in [eval-dataset.json](file:///c:/Users/raisu/OneDrive/Desktop/fullstack%20campus%20slot%20project/docs/eval-dataset.json).

---

## 6. Engineering Trade-Offs & Scaling to 100,000 Users

- **What would change at 100,000 users?**
  1. **Connection Pooling**: Place PgBouncer (or Prisma Accelerate) in front of PostgreSQL so multiple Node.js API instances don't exhaust DB connection limits.
  2. **Read Replicas & Caching**: Offload heavy `GET /api/analytics/overview` and `GET /api/resources` catalog reads to Redis caching or a PostgreSQL read replica, while keeping all booking writes on the primary.
  3. **SQL-Level Analytics**: Replace JS-side aggregation in [analyticsService.js](file:///c:/Users/raisu/OneDrive/Desktop/fullstack%20campus%20slot%20project/backend/src/services/analyticsService.js) with pre-aggregated SQL materialized views or the parameterized SQL queries in [DATABASE_DESIGN.md](file:///c:/Users/raisu/OneDrive/Desktop/fullstack%20campus%20slot%20project/docs/DATABASE_DESIGN.md).
  4. **Distributed Rate Limiting & Queues**: Move `express-rate-limit` from in-memory to a Redis store so limits hold across horizontally scaled instances, and move email/push reminders to a background job queue (e.g., BullMQ).
  5. **Token Revocation / Refresh Tokens**: Switch from 7-day access tokens to short-lived access tokens (15m) + rotating HTTP-only refresh tokens.
- **Honest Readiness Assessment**:
  - **Strong/Production-aligned**: Relational schema, GiST exclusion constraint, RBAC middleware, Zod validation, `bcryptjs`, AI fallback & schema stripping.
  - **Portfolio/Prototype-level**: In-memory rate limiting, polling-based in-app notifications (30s interval instead of WebSockets/SSE), and UTC-focused AI slot scanning rather than full per-campus timezone localization. (No synthetic load benchmarks have been run.)
