import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, Users, ShieldCheck, CalendarPlus } from 'lucide-react';
import { resourcesApi } from '../services/endpoints';
import AvailabilityTimetable from '../components/AvailabilityTimetable';
import {
  RESOURCE_TYPE_LABELS,
  formatEquipmentLabel,
  getApiErrorMessage,
  toDateInputValue,
} from '../utils/formatters';

export default function ResourceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [selectedDate, setSelectedDate] = useState(toDateInputValue());
  const [resource, setResource] = useState(null);
  const [schedule, setSchedule] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await resourcesApi.get(id, { date: selectedDate });
        if (!active) return;
        setResource(data.resource);
        setSchedule(data.schedule || []);
      } catch (err) {
        if (active) setError(getApiErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, selectedDate]);

  const handleSelectHour = (slotStart, slotEnd) => {
    navigate(
      `/bookings/new?resourceId=${id}&startTime=${encodeURIComponent(
        slotStart.toISOString()
      )}&endTime=${encodeURIComponent(slotEnd.toISOString())}`
    );
  };

  if (loading) {
    return <div className="h-64 rounded-2xl bg-slate-200/70 animate-pulse" />;
  }

  if (error || !resource) {
    return (
      <div className="space-y-4">
        <Link to="/resources" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600">
          <ArrowLeft className="w-4 h-4" />
          Back to Resources
        </Link>
        <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error || 'Resource not found'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        to="/resources"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-brand-600"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Resources
      </Link>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">
            {RESOURCE_TYPE_LABELS[resource.type] || resource.type}
          </span>
          <h1 className="mt-3 text-2xl font-bold text-slate-900">{resource.name}</h1>
          <p className="mt-2 text-sm text-slate-600 max-w-2xl">{resource.description}</p>

          <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-700">
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-slate-400" />
              {resource.building} · Floor {resource.floor}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-slate-400" />
              Capacity: {resource.capacity}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-slate-400" />
              {resource.requiresApproval ? 'Requires Admin Approval' : 'Instant Confirmation'}
            </span>
          </div>

          {resource.equipment?.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {resource.equipment.map((eq) => (
                <span
                  key={eq}
                  className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-medium"
                >
                  {formatEquipmentLabel(eq)}
                </span>
              ))}
            </div>
          )}
        </div>

        <Link
          to={`/bookings/new?resourceId=${resource.id}`}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 transition shrink-0"
        >
          <CalendarPlus className="w-4 h-4" />
          Book This Resource
        </Link>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Daily Availability Timetable</h2>
            <p className="text-xs text-slate-500">
              Click any free 1-hour slot below to jump straight into the booking form.
            </p>
          </div>
          <div>
            <label htmlFor="timetable-date" className="sr-only">
              Select Date
            </label>
            <input
              id="timetable-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>

        <AvailabilityTimetable
          dateStr={selectedDate}
          schedule={schedule}
          onSelectHour={handleSelectHour}
        />
      </div>
    </div>
  );
}
