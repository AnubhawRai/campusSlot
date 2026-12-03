const prisma = require('../config/db');
const ApiError = require('../utils/apiError');
const { intervalsOverlap } = require('../utils/timeRange');
const { extractStructuredRequirements } = require('./ai/aiProvider');

function buildUtcDate(dateStr, timeStr) {
  const iso = `${dateStr}T${timeStr}:00.000Z`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return null;
  }
  return d;
}

function findAlternativeSlotsForResource(resourceId, confirmedBookings, requestedStart, requestedEnd, limit = 3) {
  const durationMs = requestedEnd.getTime() - requestedStart.getTime();
  const baseDay = new Date(requestedStart);
  baseDay.setUTCHours(0, 0, 0, 0);

  const alternatives = [];
  // Scan operating hours 08:00 to 20:00 across the requested day and the next day
  for (let dayOffset = 0; dayOffset <= 1 && alternatives.length < limit; dayOffset += 1) {
    for (let hour = 8; hour <= 19 && alternatives.length < limit; hour += 1) {
      const candStart = new Date(baseDay);
      candStart.setUTCDate(candStart.getUTCDate() + dayOffset);
      candStart.setUTCHours(hour, 0, 0, 0);
      const candEnd = new Date(candStart.getTime() + durationMs);

      // Keep slots within 08:00 - 21:00 campus hours and strictly in the future
      if (candEnd.getUTCHours() > 21 || (candEnd.getUTCHours() === 21 && candEnd.getUTCMinutes() > 0)) {
        continue;
      }
      if (candStart.getTime() <= Date.now()) continue;
      if (candStart.getTime() === requestedStart.getTime()) continue;

      const hasConflict = confirmedBookings.some(
        (b) =>
          b.resourceId === resourceId &&
          intervalsOverlap(b.startTime, b.endTime, candStart, candEnd)
      );

      if (!hasConflict) {
        alternatives.push({
          startTime: candStart.toISOString(),
          endTime: candEnd.toISOString(),
          label: `${candStart.toISOString().slice(0, 10)} ${String(candStart.getUTCHours()).padStart(2, '0')}:00–${String(candEnd.getUTCHours()).padStart(2, '0')}:${String(candEnd.getUTCMinutes()).padStart(2, '0')} UTC`,
        });
      }
    }
  }

  return alternatives;
}

function buildMatchReasons(resource, requirements, isAvailable) {
  const reasons = [];
  if (requirements.resourceType && resource.type === requirements.resourceType) {
    reasons.push(`Matches requested space type (${resource.type.replace('_', ' ')})`);
  }
  if (requirements.minCapacity) {
    reasons.push(`Seats ${resource.capacity} (fits ${requirements.minCapacity} attendees)`);
  } else {
    reasons.push(`Capacity of ${resource.capacity} seats`);
  }
  if (requirements.equipment.length > 0) {
    reasons.push(`Includes required equipment: ${requirements.equipment.join(', ')}`);
  }
  if (requirements.building && resource.building.toLowerCase().includes(requirements.building.toLowerCase())) {
    reasons.push(`Located in ${resource.building}`);
  }
  reasons.push(
    isAvailable
      ? 'Available during your requested time window'
      : 'Booked during your requested window — alternative slots suggested below'
  );
  return reasons;
}

async function recommendResources(prompt, options = {}) {
  const { requirements, providerUsed, fallbackReason } = await extractStructuredRequirements(
    prompt,
    options
  );

  const reqDate = requirements.date || new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const reqStartStr = requirements.startTime || '10:00';
  const reqEndStr = requirements.endTime || '11:00';

  const reqStart = buildUtcDate(reqDate, reqStartStr);
  const reqEnd = buildUtcDate(reqDate, reqEndStr);

  if (!reqStart || !reqEnd || reqEnd <= reqStart) {
    throw new ApiError(
      400,
      'Could not resolve a valid time range where end time is after start time. Please include a clear slot like "tomorrow 10 AM to 12 PM".',
      'INVALID_TIME_RANGE',
      { extracted: requirements }
    );
  }

  // Query real active resources from database
  const activeResources = await prisma.resource.findMany({
    where: { isActive: true },
  });

  // Deterministic filtering (zero LLM hallucinations allowed)
  const matchingResources = activeResources.filter((r) => {
    if (requirements.resourceType && r.type !== requirements.resourceType) return false;
    if (requirements.minCapacity && r.capacity < requirements.minCapacity) return false;
    if (
      requirements.building &&
      !r.building.toLowerCase().includes(requirements.building.toLowerCase())
    ) {
      return false;
    }
    if (requirements.equipment.length > 0) {
      const hasAll = requirements.equipment.every((eq) => (r.equipment || []).includes(eq));
      if (!hasAll) return false;
    }
    return true;
  });

  if (matchingResources.length === 0) {
    return {
      providerUsed,
      fallbackReason,
      extracted: {
        ...requirements,
        date: reqDate,
        startTime: reqStartStr,
        endTime: reqEndStr,
        startTimeIso: reqStart.toISOString(),
        endTimeIso: reqEnd.toISOString(),
      },
      recommendations: [],
      message:
        'No active campus resources matched all of your criteria. Try relaxing capacity, equipment, or room type filters.',
    };
  }

  // Fetch all confirmed bookings across a 2-day scan window for availability & alternative slots
  const scanStart = new Date(reqStart);
  scanStart.setUTCHours(0, 0, 0, 0);
  const scanEnd = new Date(scanStart);
  scanEnd.setUTCDate(scanEnd.getUTCDate() + 2);

  const matchingIds = matchingResources.map((r) => r.id);
  const confirmedBookings = await prisma.booking.findMany({
    where: {
      resourceId: { in: matchingIds },
      status: 'CONFIRMED',
      startTime: { lt: scanEnd },
      endTime: { gt: scanStart },
    },
    select: {
      id: true,
      resourceId: true,
      startTime: true,
      endTime: true,
    },
  });

  // Deterministic scoring
  const scored = matchingResources.map((r) => {
    const conflicts = confirmedBookings.filter(
      (b) => b.resourceId === r.id && intervalsOverlap(b.startTime, b.endTime, reqStart, reqEnd)
    );
    const isAvailable = conflicts.length === 0;

    let score = 0;
    if (requirements.resourceType && r.type === requirements.resourceType) score += 35;
    if (requirements.equipment.length > 0) score += 30;
    if (requirements.minCapacity) {
      score += Number(((requirements.minCapacity / r.capacity) * 20).toFixed(2));
    } else {
      score += 10;
    }
    if (isAvailable) score += 25;

    const alternativeSlots = isAvailable
      ? []
      : findAlternativeSlotsForResource(r.id, confirmedBookings, reqStart, reqEnd, 3);

    return {
      resource: r,
      score: Number(score.toFixed(2)),
      isAvailable,
      requestedSlot: {
        startTime: reqStart.toISOString(),
        endTime: reqEnd.toISOString(),
      },
      alternativeSlots,
      reasons: buildMatchReasons(r, requirements, isAvailable),
    };
  });

  scored.sort((a, b) => {
    if (a.isAvailable !== b.isAvailable) return a.isAvailable ? -1 : 1;
    return b.score - a.score || a.resource.capacity - b.resource.capacity;
  });

  const topRecommendations = scored.slice(0, 5);
  const anyAvailable = topRecommendations.some((item) => item.isAvailable);

  return {
    providerUsed,
    fallbackReason,
    extracted: {
      ...requirements,
      date: reqDate,
      startTime: reqStartStr,
      endTime: reqEndStr,
      startTimeIso: reqStart.toISOString(),
      endTimeIso: reqEnd.toISOString(),
    },
    recommendations: topRecommendations,
    message: anyAvailable
      ? `Found ${topRecommendations.filter((r) => r.isAvailable).length} available matching resource(s).`
      : 'Matching resources are booked during your requested slot. Select one of the conflict-free alternative slots below.',
  };
}

module.exports = {
  recommendResources,
  findAlternativeSlotsForResource,
};
