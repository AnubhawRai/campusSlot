const prisma = require('../config/db');

async function getAnalyticsOverview(days = 14) {
  const windowDays = Math.min(Math.max(Number(days) || 14, 1), 90);
  const now = new Date();
  const windowStart = new Date(now);
  windowStart.setDate(windowStart.getDate() - windowDays);

  const [resources, allBookings] = await Promise.all([
    prisma.resource.findMany(),
    prisma.booking.findMany({
      include: {
        resource: { select: { id: true, name: true, type: true, building: true } },
        user: { select: { id: true, role: true } },
      },
    }),
  ]);

  const activeResources = resources.filter((r) => r.isActive);
  const totalBookings = allBookings.length;
  const statusCounts = {
    PENDING: 0,
    CONFIRMED: 0,
    REJECTED: 0,
    CANCELLED: 0,
  };

  for (const b of allBookings) {
    if (statusCounts[b.status] !== undefined) {
      statusCounts[b.status] += 1;
    }
  }

  const cancellationRatePct =
    totalBookings > 0 ? Number(((statusCounts.CANCELLED / totalBookings) * 100).toFixed(1)) : 0;

  // Per-resource utilization & booking frequency (using 12 operating hours/day over windowDays)
  const operatingHoursInWindow = Math.max(1, windowDays * 12);
  const resourceStatsMap = new Map();
  for (const r of activeResources) {
    resourceStatsMap.set(r.id, {
      id: r.id,
      name: r.name,
      type: r.type,
      building: r.building,
      totalBookings: 0,
      confirmedBookings: 0,
      bookedHours: 0,
      utilizationPct: 0,
    });
  }

  const peakHoursMap = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}:00`,
    bookings: 0,
  }));

  const typeCountsMap = {
    CLASSROOM: { type: 'CLASSROOM', bookings: 0, confirmedHours: 0 },
    COMPUTER_LAB: { type: 'COMPUTER_LAB', bookings: 0, confirmedHours: 0 },
    SEMINAR_HALL: { type: 'SEMINAR_HALL', bookings: 0, confirmedHours: 0 },
    MEETING_ROOM: { type: 'MEETING_ROOM', bookings: 0, confirmedHours: 0 },
  };

  const dailyTrendMap = new Map();

  for (const b of allBookings) {
    const start = new Date(b.startTime);
    const end = new Date(b.endTime);
    const durationHours = Math.max(0, (end.getTime() - start.getTime()) / (1000 * 60 * 60));

    const stat = resourceStatsMap.get(b.resourceId);
    if (stat) {
      stat.totalBookings += 1;
      if (b.status === 'CONFIRMED') {
        stat.confirmedBookings += 1;
        stat.bookedHours = Number((stat.bookedHours + durationHours).toFixed(2));
      }
    }

    if (b.resource?.type && typeCountsMap[b.resource.type]) {
      typeCountsMap[b.resource.type].bookings += 1;
      if (b.status === 'CONFIRMED') {
        typeCountsMap[b.resource.type].confirmedHours = Number(
          (typeCountsMap[b.resource.type].confirmedHours + durationHours).toFixed(2)
        );
      }
    }

    if (b.status === 'CONFIRMED' || b.status === 'PENDING') {
      const hour = start.getHours();
      if (peakHoursMap[hour]) {
        peakHoursMap[hour].bookings += 1;
      }
    }

    if (start >= windowStart) {
      const dayKey = start.toISOString().slice(0, 10);
      const dayEntry = dailyTrendMap.get(dayKey) || { date: dayKey, total: 0, confirmed: 0, cancelled: 0 };
      dayEntry.total += 1;
      if (b.status === 'CONFIRMED') dayEntry.confirmed += 1;
      if (b.status === 'CANCELLED') dayEntry.cancelled += 1;
      dailyTrendMap.set(dayKey, dayEntry);
    }
  }

  const resourceUtilization = Array.from(resourceStatsMap.values())
    .map((stat) => ({
      ...stat,
      utilizationPct: Number(
        Math.min(100, (stat.bookedHours / operatingHoursInWindow) * 100).toFixed(1)
      ),
    }))
    .sort((a, b) => b.confirmedBookings - a.confirmedBookings || b.totalBookings - a.totalBookings);

  const totalConfirmedHours = resourceUtilization.reduce((acc, r) => acc + r.bookedHours, 0);
  const overallUtilizationPct =
    activeResources.length > 0
      ? Number(
          Math.min(
            100,
            (totalConfirmedHours / (activeResources.length * operatingHoursInWindow)) * 100
          ).toFixed(1)
        )
      : 0;

  return {
    summary: {
      totalResources: resources.length,
      activeResources: activeResources.length,
      totalBookings,
      ...statusCounts,
      cancellationRatePct,
      overallUtilizationPct,
      windowDays,
    },
    topResources: resourceUtilization.slice(0, 8),
    byResourceType: Object.values(typeCountsMap),
    peakHours: peakHoursMap.filter((h) => h.hour >= 7 && h.hour <= 21),
    dailyTrend: Array.from(dailyTrendMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
  };
}

async function getAuditLogs(limit = 50) {
  return prisma.auditLog.findMany({
    include: {
      actor: {
        select: { id: true, name: true, email: true, role: true },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: Math.min(Math.max(Number(limit) || 50, 1), 200),
  });
}

module.exports = {
  getAnalyticsOverview,
  getAuditLogs,
};
