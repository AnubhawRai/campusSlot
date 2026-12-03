# CampusSlot Pro — System Architecture

## High-Level Architecture

```text
+-------------------------------------------------------------------+
|                        React + Vite SPA                           |
|  - Student / Faculty / Admin Dashboards                           |
|  - Resource Search & Availability Timetable                       |
|  - Booking Workflow & Notifications                               |
|  - AI Smart Resource Advisor UI                                   |
|  - Recharts Utilization Analytics                                 |
+---------------------------------+---------------------------------+
                                  | HTTPS / REST JSON (Bearer JWT)
                                  v
+-------------------------------------------------------------------+
|                    Express.js REST API (Node.js)                  |
|                                                                   |
|  [Helmet] -> [CORS] -> [Rate Limiter] -> [JWT Auth & RBAC]        |
|                                                                   |
|  Routes -> Zod Validation -> Controllers -> Services              |
|    - AuthService (bcrypt + JWT)                                   |
|    - ResourceService (filtering + real-time availability)         |
|    - BookingService (transactions + overlap check + audit logs)   |
|    - NotificationService (in-app lifecycle notifications)         |
|    - AnalyticsService (SQL aggregations for utilization/peaks)    |
|    - AdvisorService (Provider Abstraction -> Zod -> SQL -> Rank)  |
+------------------+----------------------------------+-------------+
                   | Prisma ORM + Parameterized SQL   | HTTPS JSON
                   v                                  v
+----------------------------------+   +----------------------------+
|         PostgreSQL 16            |   |   AI Provider Abstraction  |
|  - Normalized tables             |   |  - GeminiProvider (REST)   |
|  - btree_gist + EXCLUDE USING    |   |  - RuleBasedFallback       |
|    gist on tstzrange('[)')       |   |    (deterministic parser)  |
|  - GIN index on equipment[]      |   +----------------------------+
+----------------------------------+
```

## Key Architectural Decisions

1. **Layered Backend (`routes -> validators -> controllers -> services -> Prisma`)**
   - Keeps HTTP concerns (status codes, cookies/headers) separate from business logic and database transactions.
   - Makes unit and integration testing straightforward with Vitest + Supertest.

2. **Database-First Concurrency Safety**
   - Application-level overlap checks alone suffer from TOCTOU (Time-Of-Check to Time-Of-Use) race conditions when two requests arrive simultaneously.
   - PostgreSQL enforces a GiST exclusion constraint (`bookings_no_overlapping_confirmed`) over `(resource_id, tstzrange(start_time, end_time, '[)')) WHERE (status = 'CONFIRMED')`, backed by row-level locking inside `$transaction`.

3. **Guarded AI Smart Resource Advisor**
   - The LLM is strictly confined to **structured requirement extraction** (`natural language -> JSON`).
   - Zod validates the extracted structure; PostgreSQL checks real availability; deterministic scoring ranks rooms; the user must explicitly submit via the standard booking API, which revalidates everything inside a transaction.
