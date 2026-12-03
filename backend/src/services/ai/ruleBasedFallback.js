/**
 * Deterministic rule-based natural language requirement parser.
 * Serves as a zero-dependency fallback whenever an LLM key is missing,
 * quota is exceeded, network fails, or LLM output fails Zod validation.
 */

const EQUIPMENT_KEYWORDS = {
  projector: ['projector', 'projection', 'beamer'],
  workstations: ['workstation', 'workstations', 'computers', 'pcs', 'desktop', 'systems'],
  whiteboard: ['whiteboard', 'board'],
  smartboard: ['smartboard', 'smart board', 'interactive board'],
  microphone: ['mic', 'microphone', 'mics'],
  audio_system: ['audio', 'speaker', 'speakers', 'sound system'],
  video_conferencing: ['video conferencing', 'zoom', 'hybrid', 'webcam', 'camera'],
  ac: ['ac', 'air conditioned', 'air conditioning'],
  tv_display: ['tv', 'display', 'screen', 'monitor'],
  ethernet: ['ethernet', 'lan', 'wired internet'],
};

function formatIsoDate(date) {
  return date.toISOString().slice(0, 10);
}

function to24Hour(hour, minute, meridiem) {
  let h = Number(hour);
  const m = Number(minute || 0);
  if (meridiem) {
    const mer = meridiem.toLowerCase();
    if (mer === 'pm' && h < 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
  }
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function parseRuleBasedRequirements(prompt, referenceDate = new Date()) {
  const text = String(prompt || '').trim();
  const lower = text.toLowerCase();
  const ambiguities = [];

  // 1. Date parsing
  let date = null;
  const isoMatch = lower.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    date = isoMatch[1];
  } else if (lower.includes('day after tomorrow')) {
    const d = new Date(referenceDate);
    d.setDate(d.getDate() + 2);
    date = formatIsoDate(d);
  } else if (lower.includes('tomorrow')) {
    const d = new Date(referenceDate);
    d.setDate(d.getDate() + 1);
    date = formatIsoDate(d);
  } else if (lower.includes('today')) {
    date = formatIsoDate(referenceDate);
  } else {
    ambiguities.push('No explicit date specified; defaulted to tomorrow.');
    const d = new Date(referenceDate);
    d.setDate(d.getDate() + 1);
    date = formatIsoDate(d);
  }

  // 2. Time range parsing (e.g. "10 AM and 1 PM", "10:30am - 12:30pm", "14:00 to 16:00")
  let startTime = null;
  let endTime = null;
  const rangeRegex =
    /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:to|and|-|–|until)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i;
  const rangeMatch = text.match(rangeRegex);

  if (rangeMatch && (rangeMatch[3] || rangeMatch[6] || rangeMatch[2] || rangeMatch[5])) {
    const [, h1, m1, mer1, h2, m2, mer2] = rangeMatch;
    const inferredMer1 = mer1 || (Number(h1) <= 7 ? 'pm' : mer2 === 'am' ? 'am' : null);
    startTime = to24Hour(h1, m1, inferredMer1);
    endTime = to24Hour(h2, m2, mer2 || mer1);
  } else if (lower.includes('morning')) {
    startTime = '09:00';
    endTime = '11:00';
    ambiguities.push('Interpreted "morning" as 09:00–11:00.');
  } else if (lower.includes('afternoon')) {
    startTime = '14:00';
    endTime = '16:00';
    ambiguities.push('Interpreted "afternoon" as 14:00–16:00.');
  } else if (lower.includes('evening')) {
    startTime = '17:00';
    endTime = '19:00';
    ambiguities.push('Interpreted "evening" as 17:00–19:00.');
  } else {
    startTime = '10:00';
    endTime = '11:00';
    ambiguities.push('No time range specified; defaulted to 10:00–11:00.');
  }

  // 3. Capacity parsing (e.g. "40 students", "for 50 people", "capacity 30")
  let minCapacity = null;
  const capMatch =
    lower.match(/(?:for|capacity(?:\s+of)?|seat(?:ing)?(?:\s+for)?)\s+(\d{1,4})\b/) ||
    lower.match(/\b(\d{1,4})\s+(?:students|people|attendees|participants|seats|members)\b/);
  if (capMatch) {
    minCapacity = Number(capMatch[1]);
  }

  // 4. Resource type parsing
  let resourceType = null;
  if (/\b(computer lab|cs lab|coding lab|programming lab|lab|laboratory)\b/.test(lower)) {
    resourceType = 'COMPUTER_LAB';
  } else if (/\b(seminar hall|auditorium|seminar room|symposium)\b/.test(lower)) {
    resourceType = 'SEMINAR_HALL';
  } else if (/\b(meeting room|conference room|board room|boardroom|huddle)\b/.test(lower)) {
    resourceType = 'MEETING_ROOM';
  } else if (/\b(classroom|lecture hall|lecture room|class room)\b/.test(lower)) {
    resourceType = 'CLASSROOM';
  }

  // 5. Equipment parsing
  const equipmentSet = new Set();
  for (const [canonical, synonyms] of Object.entries(EQUIPMENT_KEYWORDS)) {
    if (synonyms.some((kw) => lower.includes(kw))) {
      equipmentSet.add(canonical);
    }
  }

  // 6. Building hint
  let building = null;
  const buildingMatch = text.match(/\bin\s+(Turing Block|Academic Block [AB]|Central Innovation Wing|Administration Block)\b/i);
  if (buildingMatch) {
    building = buildingMatch[1];
  }

  return {
    date,
    startTime,
    endTime,
    minCapacity,
    resourceType,
    equipment: Array.from(equipmentSet),
    building,
    ambiguities,
  };
}

module.exports = { parseRuleBasedRequirements };
