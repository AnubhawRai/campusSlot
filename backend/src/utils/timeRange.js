/**
 * Half-open interval [start, end) overlap check.
 * Adjacent slots (e.g., 10:00-11:00 and 11:00-12:00) do NOT overlap.
 */
function intervalsOverlap(aStart, aEnd, bStart, bEnd) {
  const s1 = new Date(aStart).getTime();
  const e1 = new Date(aEnd).getTime();
  const s2 = new Date(bStart).getTime();
  const e2 = new Date(bEnd).getTime();
  return s1 < e2 && e1 > s2;
}

module.exports = { intervalsOverlap };
