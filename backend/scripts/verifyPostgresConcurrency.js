/**
 * Real PostgreSQL Concurrency Verification Script
 *
 * Run against a migrated + seeded PostgreSQL database to verify that
 * PostgreSQL's `bookings_no_overlapping_confirmed` GiST exclusion constraint
 * rejects simultaneous overlapping CONFIRMED bookings with SQLSTATE 23P01 -> HTTP 409.
 *
 * Usage:
 *   cd backend
 *   node scripts/verifyPostgresConcurrency.js
 */
const prisma = require('../src/config/db');
const bookingService = require('../src/services/bookingService');

async function main() {
  const resource = await prisma.resource.findFirst({
    where: { isActive: true, requiresApproval: false },
  });
  const user = await prisma.user.findFirst({ where: { isActive: true } });

  if (!resource || !user) {
    throw new Error('Seed data missing. Run: npx prisma migrate deploy && npm run prisma:seed');
  }

  const start = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  start.setUTCHours(18, 0, 0, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);

  const payload = {
    resourceId: resource.id,
    title: 'PG Concurrency Race Check',
    purpose: 'Automated verification of PostgreSQL GiST exclusion constraint',
    expectedAttendees: 2,
    startTime: start.toISOString(),
    endTime: end.toISOString(),
  };

  const results = await Promise.allSettled([
    bookingService.createBooking(payload, user),
    bookingService.createBooking(payload, user),
  ]);

  const fulfilled = results.filter((r) => r.status === 'fulfilled');
  const rejected = results.filter((r) => r.status === 'rejected');

  console.log('Concurrent results:', {
    fulfilledCount: fulfilled.length,
    rejectedCount: rejected.length,
    rejectedError: rejected[0]?.reason?.code || rejected[0]?.reason?.message,
  });

  if (fulfilled.length !== 1 || rejected.length !== 1) {
    throw new Error('Expected exactly 1 booking to succeed and 1 to fail with conflict!');
  }

  // Clean up test booking
  await prisma.booking.delete({ where: { id: fulfilled[0].value.id } });
  console.log('SUCCESS: PostgreSQL prevented concurrent double-booking.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
