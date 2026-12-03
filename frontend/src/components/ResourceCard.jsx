import { Link } from 'react-router-dom';
import { Building2, Users, CheckCircle2, Clock, ArrowRight } from 'lucide-react';
import { RESOURCE_TYPE_LABELS, formatEquipmentLabel } from '../utils/formatters';

export default function ResourceCard({ resource, queryRange }) {
  const bookingUrl = queryRange
    ? `/bookings/new?resourceId=${resource.id}&startTime=${encodeURIComponent(
        queryRange.startTime
      )}&endTime=${encodeURIComponent(queryRange.endTime)}`
    : `/bookings/new?resourceId=${resource.id}`;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between hover:border-brand-300 hover:shadow-md transition">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">
            {RESOURCE_TYPE_LABELS[resource.type] || resource.type}
          </span>
          {resource.isAvailable === false ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-medium">
              Conflict in Slot
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Available
            </span>
          )}
        </div>

        <h3 className="mt-3 text-lg font-bold text-slate-900">{resource.name}</h3>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1">
            <Building2 className="w-3.5 h-3.5 text-slate-400" />
            {resource.building} · Floor {resource.floor}
          </span>
          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-slate-400" />
            Up to {resource.capacity} seats
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            {resource.requiresApproval ? 'Admin Approval' : 'Instant Confirm'}
          </span>
        </div>

        {resource.description && (
          <p className="mt-3 text-sm text-slate-600 line-clamp-2">{resource.description}</p>
        )}

        {resource.equipment?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {resource.equipment.map((eq) => (
              <span
                key={eq}
                className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-medium"
              >
                {formatEquipmentLabel(eq)}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
        <Link
          to={`/resources/${resource.id}`}
          className="text-sm font-medium text-slate-700 hover:text-brand-600"
        >
          View Schedule
        </Link>
        <Link
          to={bookingUrl}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 transition"
        >
          Book Slot
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
