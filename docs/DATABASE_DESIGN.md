# CampusSlot Pro — Relational Database Design

## 1. Tables & Relationships

| Table | Purpose | Key Relationships |
|---|---|---|
| `users` | Stores students, faculty, and administrators with hashed passwords (`bcrypt`) and role/active status. | `1:N` with `bookings` (`user_id`), `1:N` with `bookings` (`reviewed_by`), `1:N` with `notifications`, `1:N` with `audit_logs`. |
| `resources` | Catalog of bookable campus spaces (classrooms, computer labs, seminar halls, meeting rooms) with capacity and `equipment TEXT[]`. | `1:N` with `bookings`. |
| `bookings` | Tracks reservation requests and confirmed/rejected/cancelled states with `[start_time, end_time)` half-open intervals. | `N:1` with `resources`, `N:1` with `users` (requester & reviewer), `1:N` with `notifications`. |
| `notifications` | In-app notifications for booking creation, approval, rejection, cancellation, and reminders. | `N:1` with `users`, `N:1` (nullable) with `bookings`. |
| `audit_logs` | Immutable trail of administrative and booking lifecycle actions (`actor_id`, `action`, `entity_type`, `entity_id`, `metadata JSONB`). | `N:1` (nullable) with `users`. |

## 2. Concurrency-Safe Conflict Prevention (App-Level vs Database-Level)

### Overlap Definition
Two intervals `[A.start, A.end)` and `[B.start, B.end)` overlap if and only if:

```sql
A.start_time < B.end_time AND A.end_time > B.start_time
```

Because intervals are half-open `[start_time, end_time)`, adjacent bookings like `10:00–11:00` and `11:00–12:00` satisfy `10:00 < 12:00` (`true`) and `11:00 > 11:00` (`false`), so they do **not** conflict.

### Trade-offs: Application-Level vs Database-Level Protection
- **Application-level check only**: Readable and provides friendly error messages, but under concurrent requests (`READ COMMITTED`), two transactions can both read "0 conflicts" and both insert `CONFIRMED` rows, causing a double booking.
- **Database-level `EXCLUDE USING gist` constraint**:
  ```sql
  ALTER TABLE bookings
  ADD CONSTRAINT bookings_no_overlapping_confirmed
  EXCLUDE USING gist (
    resource_id WITH =,
    tstzrange(start_time, end_time, '[)') WITH &&
  )
  WHERE (status = 'CONFIRMED');
  ```
  PostgreSQL acquires index-level locks in the GiST index during insert/update, making double-booked `CONFIRMED` slots **physically impossible** regardless of how many Node.js processes or concurrent requests run.
- **Combined strategy in CampusSlot Pro**: Inside a Prisma transaction (`$transaction`), we lock the target `resource` row with `SELECT id FROM resources WHERE id = $1 FOR UPDATE`, run an explicit interval overlap check for friendly domain feedback, and rely on the GiST exclusion constraint (`23P01`) as an unbreakable safety net.

---

## 3. Seven Essential SQL Query Examples

### 1. Finding Available Resources for a Requested Time Slot
```sql
SELECT r.*
FROM resources r
WHERE r.is_active = true
  AND r.capacity >= $1
  AND ($2::"ResourceType" IS NULL OR r.type = $2::"ResourceType")
  AND ($3::text[] IS NULL OR r.equipment @> $3::text[])
  AND NOT EXISTS (
    SELECT 1
    FROM bookings b
    WHERE b.resource_id = r.id
      AND b.status = 'CONFIRMED'
      AND b.start_time < $5::timestamptz
      AND b.end_time > $4::timestamptz
  )
ORDER BY r.capacity ASC, r.name ASC;
```

### 2. Detecting Booking Conflicts
```sql
SELECT id, title, start_time, end_time, status
FROM bookings
WHERE resource_id = $1::uuid
  AND status = 'CONFIRMED'
  AND start_time < $3::timestamptz
  AND end_time > $2::timestamptz
  AND ($4::uuid IS NULL OR id <> $4::uuid);
```

### 3. Calculating Resource Utilization (Booked Hours vs Available Window)
```sql
-- Assuming a 12-hour daily campus operating window (08:00–20:00) over N days
SELECT
  r.id,
  r.name,
  r.type,
  ROUND(
    COALESCE(
      SUM(EXTRACT(EPOCH FROM (b.end_time - b.start_time)) / 3600.0),
      0
    )::numeric,
    2
  ) AS booked_hours,
  ROUND(
    (
      COALESCE(SUM(EXTRACT(EPOCH FROM (b.end_time - b.start_time)) / 3600.0), 0)
      / NULLIF($3::numeric * 12.0, 0)
    ) * 100.0,
    2
  ) AS utilization_pct
FROM resources r
LEFT JOIN bookings b
  ON b.resource_id = r.id
  AND b.status = 'CONFIRMED'
  AND b.start_time >= $1::timestamptz
  AND b.end_time <= $2::timestamptz
WHERE r.is_active = true
GROUP BY r.id, r.name, r.type
ORDER BY utilization_pct DESC;
```

### 4. Finding the Most Frequently Booked Resources
```sql
SELECT
  r.id,
  r.name,
  r.type,
  r.building,
  COUNT(b.id)::int AS total_bookings,
  COUNT(b.id) FILTER (WHERE b.status = 'CONFIRMED')::int AS confirmed_bookings
FROM resources r
LEFT JOIN bookings b ON b.resource_id = r.id
GROUP BY r.id, r.name, r.type, r.building
ORDER BY confirmed_bookings DESC, total_bookings DESC
LIMIT 10;
```

### 5. Retrieving Booking History for a User (with Resource & Reviewer Details)
```sql
SELECT
  b.id,
  b.title,
  b.status,
  b.start_time,
  b.end_time,
  b.expected_attendees,
  r.name AS resource_name,
  r.building,
  rev.name AS reviewed_by_name
FROM bookings b
JOIN resources r ON r.id = b.resource_id
LEFT JOIN users rev ON rev.id = b.reviewed_by
WHERE b.user_id = $1::uuid
ORDER BY b.created_at DESC
LIMIT $2 OFFSET $3;
```

### 6. Calculating Cancellation Rates (Overall & By Role)
```sql
SELECT
  u.role,
  COUNT(b.id)::int AS total_bookings,
  COUNT(b.id) FILTER (WHERE b.status = 'CANCELLED')::int AS cancelled_bookings,
  ROUND(
    (
      COUNT(b.id) FILTER (WHERE b.status = 'CANCELLED')::numeric
      / NULLIF(COUNT(b.id), 0)
    ) * 100.0,
    2
  ) AS cancellation_rate_pct
FROM bookings b
JOIN users u ON u.id = b.user_id
GROUP BY u.role
ORDER BY cancellation_rate_pct DESC;
```

### 7. Finding Peak Booking Hours
```sql
SELECT
  EXTRACT(HOUR FROM start_time AT TIME ZONE 'UTC')::int AS hour_of_day,
  COUNT(*)::int AS booking_count
FROM bookings
WHERE status IN ('CONFIRMED', 'PENDING')
GROUP BY hour_of_day
ORDER BY booking_count DESC, hour_of_day ASC;
```
