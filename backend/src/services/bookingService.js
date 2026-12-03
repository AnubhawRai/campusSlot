const prisma = require('../config/db');
const ApiError = require('../utils/apiError');
const { recordAuditLog } = require('../utils/audit');
const { intervalsOverlap } = require('../utils/timeRange');

const BOOKING_INCLUDE = {
  resource: {
    select: {
      id: true,
      name: true,
      type: true,
      building: true,
      floor: true,
      capacity: true,
      requiresApproval: true,
    },
  },
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      department: true,
    },
  },
  reviewer: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
};

/**
 * Finds confirmed bookings for the same resource that overlap [startTime, endTime).
 */
async function findConfirmedConflicts({ resourceId, startTime, endTime, excludeBookingId }, tx = prisma) {
  const candidates = await tx.booking.findMany({
    where: {
      resourceId,
      status: 'CONFIRMED',
      startTime: { lt: new Date(endTime) },
      endTime: { gt: new Date(startTime) },
      ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
    },
    select: {
      id: true,
      title: true,
      startTime: true,
      endTime: true,
      status: true,
    },
  });

  return candidates.filter((b) => intervalsOverlap(b.startTime, b.endTime, startTime, endTime));
}

async function checkConflicts({ resourceId, startTime, endTime, excludeBookingId }) {
  const resource = await prisma.resource.findUnique({ where: { id: resourceId } });
  if (!resource) {
    throw new ApiError(404, 'Resource not found', 'NOT_FOUND');
  }

  const conflicts = await findConfirmedConflicts({
    resourceId,
    startTime,
    endTime,
    excludeBookingId,
  });

  return {
    hasConflict: conflicts.length > 0,
    conflictingBookings: conflicts,
  };
}

async function createBooking(payload, user) {
  const { resourceId, title, purpose, expectedAttendees, startTime, endTime } = payload;
  const reqStart = new Date(startTime);
  const reqEnd = new Date(endTime);

  return prisma.$transaction(async (tx) => {
    // Acquire a MySQL InnoDB row-level lock on the resource to serialize concurrent requests
    // for the same room inside this transaction.
    await tx.$queryRaw`SELECT id FROM resources WHERE id = ${resourceId} FOR UPDATE`;

    const resource = await tx.resource.findUnique({ where: { id: resourceId } });
    if (!resource) {
      throw new ApiError(404, 'Resource not found', 'NOT_FOUND');
    }

    if (!resource.isActive) {
      throw new ApiError(400, 'This resource is currently deactivated and cannot be booked', 'RESOURCE_INACTIVE');
    }

    if (expectedAttendees > resource.capacity) {
      throw new ApiError(
        400,
        `Expected attendees (${expectedAttendees}) exceeds resource capacity (${resource.capacity})`,
        'CAPACITY_EXCEEDED'
      );
    }

    const conflicts = await findConfirmedConflicts(
      { resourceId, startTime: reqStart, endTime: reqEnd },
      tx
    );

    if (conflicts.length > 0) {
      throw new ApiError(
        409,
        'This resource already has a confirmed booking during the requested time slot.',
        'BOOKING_CONFLICT',
        { conflictingBookings: conflicts }
      );
    }

    const autoConfirm = !resource.requiresApproval || user.role === 'ADMIN';
    const initialStatus = autoConfirm ? 'CONFIRMED' : 'PENDING';

    const booking = await tx.booking.create({
      data: {
        resourceId,
        userId: user.id,
        title,
        purpose: purpose || '',
        expectedAttendees,
        startTime: reqStart,
        endTime: reqEnd,
        status: initialStatus,
        reviewedBy: autoConfirm && user.role === 'ADMIN' ? user.id : null,
        reviewedAt: autoConfirm ? new Date() : null,
      },
      include: BOOKING_INCLUDE,
    });

    await tx.notification.create({
      data: {
        userId: user.id,
        bookingId: booking.id,
        type: autoConfirm ? 'BOOKING_APPROVED' : 'BOOKING_CREATED',
        title: autoConfirm ? `Booking Confirmed: ${title}` : `Booking Submitted: ${title}`,
        message: autoConfirm
          ? `Your booking for ${resource.name} has been confirmed.`
          : `Your booking request for ${resource.name} is pending administrator approval.`,
      },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'BOOKING_CREATED',
        entityType: 'BOOKING',
        entityId: booking.id,
        metadata: {
          resourceId,
          status: initialStatus,
          startTime: reqStart.toISOString(),
          endTime: reqEnd.toISOString(),
        },
      },
      tx
    );

    return booking;
  });
}

async function listBookings(query, user) {
  const { status, resourceId, scope, from, to, page, limit } = query;

  if (scope === 'all' && user.role !== 'ADMIN') {
    throw new ApiError(403, 'Only administrators can view all users bookings', 'FORBIDDEN');
  }

  const where = {};
  if (scope !== 'all') {
    where.userId = user.id;
  }
  if (status) where.status = status;
  if (resourceId) where.resourceId = resourceId;
  if (from || to) {
    where.startTime = {
      ...(from ? { gte: new Date(from) } : {}),
      ...(to ? { lte: new Date(to) } : {}),
    };
  }

  const skip = (page - 1) * limit;

  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      include: BOOKING_INCLUDE,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.booking.count({ where }),
  ]);

  return {
    bookings,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function getBookingById(bookingId, user) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: BOOKING_INCLUDE,
  });

  if (!booking) {
    throw new ApiError(404, 'Booking not found', 'NOT_FOUND');
  }

  if (booking.userId !== user.id && user.role !== 'ADMIN') {
    throw new ApiError(403, 'You are not authorized to view this booking', 'FORBIDDEN');
  }

  return booking;
}

async function approveBooking(bookingId, adminUser) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { resource: true },
    });

    if (!existing) {
      throw new ApiError(404, 'Booking not found', 'NOT_FOUND');
    }

    if (existing.status !== 'PENDING') {
      throw new ApiError(
        400,
        `Only PENDING bookings can be approved (current status: ${existing.status})`,
        'INVALID_BOOKING_STATUS'
      );
    }

    // Lock the resource row before checking conflicts and transitioning to CONFIRMED
    await tx.$queryRaw`SELECT id FROM resources WHERE id = ${existing.resourceId} FOR UPDATE`;

    if (!existing.resource?.isActive) {
      throw new ApiError(400, 'Cannot approve booking for a deactivated resource', 'RESOURCE_INACTIVE');
    }

    const conflicts = await findConfirmedConflicts(
      {
        resourceId: existing.resourceId,
        startTime: existing.startTime,
        endTime: existing.endTime,
        excludeBookingId: bookingId,
      },
      tx
    );

    if (conflicts.length > 0) {
      throw new ApiError(
        409,
        'Cannot approve: another confirmed booking overlaps this time slot.',
        'BOOKING_CONFLICT',
        { conflictingBookings: conflicts }
      );
    }

    const updated = await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: 'CONFIRMED',
        reviewedBy: adminUser.id,
        reviewedAt: new Date(),
      },
      include: BOOKING_INCLUDE,
    });

    await tx.notification.create({
      data: {
        userId: existing.userId,
        bookingId,
        type: 'BOOKING_APPROVED',
        title: `Booking Approved: ${existing.title}`,
        message: `Your booking for ${existing.resource.name} has been approved.`,
      },
    });

    await recordAuditLog(
      {
        actorId: adminUser.id,
        action: 'BOOKING_APPROVED',
        entityType: 'BOOKING',
        entityId: bookingId,
        metadata: { resourceId: existing.resourceId, userId: existing.userId },
      },
      tx
    );

    return updated;
  });
}

async function rejectBooking(bookingId, adminUser, reason) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { resource: true },
    });

    if (!existing) {
      throw new ApiError(404, 'Booking not found', 'NOT_FOUND');
    }

    if (existing.status !== 'PENDING') {
      throw new ApiError(
        400,
        `Only PENDING bookings can be rejected (current status: ${existing.status})`,
        'INVALID_BOOKING_STATUS'
      );
    }

    const updated = await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: 'REJECTED',
        reviewedBy: adminUser.id,
        reviewedAt: new Date(),
        rejectionReason: reason,
      },
      include: BOOKING_INCLUDE,
    });

    await tx.notification.create({
      data: {
        userId: existing.userId,
        bookingId,
        type: 'BOOKING_REJECTED',
        title: `Booking Rejected: ${existing.title}`,
        message: `Your request for ${existing.resource.name} was rejected: ${reason}`,
      },
    });

    await recordAuditLog(
      {
        actorId: adminUser.id,
        action: 'BOOKING_REJECTED',
        entityType: 'BOOKING',
        entityId: bookingId,
        metadata: { reason },
      },
      tx
    );

    return updated;
  });
}

async function cancelBooking(bookingId, currentUser, reason) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { resource: true },
    });

    if (!existing) {
      throw new ApiError(404, 'Booking not found', 'NOT_FOUND');
    }

    if (existing.userId !== currentUser.id && currentUser.role !== 'ADMIN') {
      throw new ApiError(403, 'You are not authorized to cancel this booking', 'FORBIDDEN');
    }

    if (!['PENDING', 'CONFIRMED'].includes(existing.status)) {
      throw new ApiError(
        400,
        `Cannot cancel a booking with status ${existing.status}`,
        'INVALID_BOOKING_STATUS'
      );
    }

    if (new Date(existing.endTime) <= new Date() && currentUser.role !== 'ADMIN') {
      throw new ApiError(400, 'Completed bookings cannot be cancelled', 'BOOKING_ALREADY_ENDED');
    }

    const updated = await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: 'CANCELLED',
        cancellationReason: reason || 'Cancelled by user',
      },
      include: BOOKING_INCLUDE,
    });

    await tx.notification.create({
      data: {
        userId: existing.userId,
        bookingId,
        type: 'BOOKING_CANCELLED',
        title: `Booking Cancelled: ${existing.title}`,
        message: `Your booking for ${existing.resource.name} was cancelled.`,
      },
    });

    await recordAuditLog(
      {
        actorId: currentUser.id,
        action: 'BOOKING_CANCELLED',
        entityType: 'BOOKING',
        entityId: bookingId,
        metadata: { previousStatus: existing.status, reason },
      },
      tx
    );

    return updated;
  });
}

module.exports = {
  findConfirmedConflicts,
  checkConflicts,
  createBooking,
  listBookings,
  getBookingById,
  approveBooking,
  rejectBooking,
  cancelBooking,
};
