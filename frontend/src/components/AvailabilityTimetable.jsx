import StatusBadge from './StatusBadge';

const HOURS = Array.from({ length: 13 }, (_, idx) => idx + 8); // 08:00 to 20:00

export default function AvailabilityTimetable({ dateStr, schedule = [], onSelectHour }) {
  const slots = HOURS.map((hour) => {
    const slotStart = new Date(`${dateStr}T${String(hour).padStart(2, '0')}:00:00`);
    const slotEnd = new Date(slotStart.getTime() + 60 * 60 * 1000);

    const matchingBookings = schedule.filter((b) => {
      const bStart = new Date(b.startTime);
      const bEnd = new Date(b.endTime);
      return bStart < slotEnd && bEnd > slotStart;
    });

    const confirmed = matchingBookings.find((b) => b.status === 'CONFIRMED');
    const pending = matchingBookings.find((b) => b.status === 'PENDING');

    return {
      hour,
      label: `${String(hour).padStart(2, '0')}:00 – ${String(hour + 1).padStart(2, '0')}:00`,
      confirmed,
      pending,
      slotStart,
      slotEnd,
    };
  });

  return (
    <div className="space-y-2">
      {slots.map((slot) => {
        const isBlocked = Boolean(slot.confirmed);
        return (
          <div
            key={slot.hour}
            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border ${
              isBlocked
                ? 'bg-rose-50/50 border-rose-200'
                : slot.pending
                ? 'bg-amber-50/50 border-amber-200'
                : 'bg-emerald-50/40 border-emerald-200'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs font-semibold text-slate-700 w-28 shrink-0">
                {slot.label}
              </span>
              {slot.confirmed ? (
                <div className="flex items-center gap-2">
                  <StatusBadge status="CONFIRMED" />
                  <span className="text-sm font-medium text-slate-800">{slot.confirmed.title}</span>
                </div>
              ) : slot.pending ? (
                <div className="flex items-center gap-2">
                  <StatusBadge status="PENDING" />
                  <span className="text-sm text-slate-700">{slot.pending.title}</span>
                </div>
              ) : (
                <span className="text-sm font-medium text-emerald-700">Available</span>
              )}
            </div>

            {!isBlocked && onSelectHour && (
              <button
                type="button"
                onClick={() => onSelectHour(slot.slotStart, slot.slotEnd)}
                className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-brand-700 hover:bg-brand-50 transition"
              >
                Select Slot
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
