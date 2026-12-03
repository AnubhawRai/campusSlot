const prisma = require('../config/db');
const ApiError = require('../utils/apiError');
const { recordAuditLog } = require('../utils/audit');

async function listResources(filters, requesterRole = null) {
  const {
    type,
    building,
    minCapacity,
    equipment = [],
    search,
    startTime,
    endTime,
    onlyAvailable,
    includeInactive,
  } = filters;

  const where = {};

  // Only ADMIN users can inspect deactivated resources
  if (!(includeInactive && requesterRole === 'ADMIN')) {
    where.isActive = true;
  }

  if (type) where.type = type;
  if (building) where.building = { contains: building };
  if (minCapacity) where.capacity = { gte: minCapacity };
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { building: { contains: search } },
      { description: { contains: search } },
    ];
  }

  const rawResources = await prisma.resource.findMany({
    where,
    orderBy: [{ capacity: 'asc' }, { name: 'asc' }],
  });

  const resources =
    equipment.length > 0
      ? rawResources.filter((r) => {
          const list = Array.isArray(r.equipment) ? r.equipment : [];
          return equipment.every((eq) => list.includes(eq));
        })
      : rawResources;

  // When a requested time window is supplied, compute real-time availability from CONFIRMED bookings
  if (startTime && endTime) {
    const reqStart = new Date(startTime);
    const reqEnd = new Date(endTime);

    const resourceIds = resources.map((r) => r.id);
    const overlappingConfirmed =
      resourceIds.length === 0
        ? []
        : await prisma.booking.findMany({
            where: {
              resourceId: { in: resourceIds },
              status: 'CONFIRMED',
              startTime: { lt: reqEnd },
              endTime: { gt: reqStart },
            },
            select: {
              id: true,
              resourceId: true,
              startTime: true,
              endTime: true,
            },
          });

    const conflictMap = new Map();
    for (const b of overlappingConfirmed) {
      conflictMap.set(b.resourceId, (conflictMap.get(b.resourceId) || 0) + 1);
    }

    const enriched = resources.map((r) => {
      const conflicts = conflictMap.get(r.id) || 0;
      return {
        ...r,
        isAvailable: r.isActive && conflicts === 0,
        conflictingBookingsCount: conflicts,
      };
    });

    return onlyAvailable ? enriched.filter((r) => r.isAvailable) : enriched;
  }

  return resources.map((r) => ({
    ...r,
    isAvailable: r.isActive,
    conflictingBookingsCount: 0,
  }));
}

async function getResourceById(resourceId, { date } = {}) {
  const resource = await prisma.resource.findUnique({
    where: { id: resourceId },
  });

  if (!resource) {
    throw new ApiError(404, 'Resource not found', 'NOT_FOUND');
  }

  const windowStart = date ? new Date(`${date}T00:00:00.000Z`) : new Date();
  const windowEnd = new Date(windowStart);
  windowEnd.setUTCDate(windowEnd.getUTCDate() + (date ? 1 : 7));

  const schedule = await prisma.booking.findMany({
    where: {
      resourceId,
      status: { in: ['CONFIRMED', 'PENDING'] },
      startTime: { lt: windowEnd },
      endTime: { gt: windowStart },
    },
    select: {
      id: true,
      title: true,
      status: true,
      startTime: true,
      endTime: true,
    },
    orderBy: { startTime: 'asc' },
  });

  return { resource, schedule };
}

async function createResource(data, actorId) {
  return prisma.$transaction(async (tx) => {
    const resource = await tx.resource.create({ data });

    await recordAuditLog(
      {
        actorId,
        action: 'RESOURCE_CREATED',
        entityType: 'RESOURCE',
        entityId: resource.id,
        metadata: { name: resource.name, type: resource.type, capacity: resource.capacity },
      },
      tx
    );

    return resource;
  });
}

async function updateResource(resourceId, data, actorId) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.resource.findUnique({ where: { id: resourceId } });
    if (!existing) {
      throw new ApiError(404, 'Resource not found', 'NOT_FOUND');
    }

    const updated = await tx.resource.update({
      where: { id: resourceId },
      data,
    });

    await recordAuditLog(
      {
        actorId,
        action: 'RESOURCE_UPDATED',
        entityType: 'RESOURCE',
        entityId: resourceId,
        metadata: { updatedFields: Object.keys(data) },
      },
      tx
    );

    return updated;
  });
}

async function deactivateResource(resourceId, actorId) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.resource.findUnique({ where: { id: resourceId } });
    if (!existing) {
      throw new ApiError(404, 'Resource not found', 'NOT_FOUND');
    }

    const deactivated = await tx.resource.update({
      where: { id: resourceId },
      data: { isActive: false },
    });

    await recordAuditLog(
      {
        actorId,
        action: 'RESOURCE_DEACTIVATED',
        entityType: 'RESOURCE',
        entityId: resourceId,
        metadata: { name: existing.name },
      },
      tx
    );

    return deactivated;
  });
}

module.exports = {
  listResources,
  getResourceById,
  createResource,
  updateResource,
  deactivateResource,
};
