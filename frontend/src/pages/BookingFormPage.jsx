import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarPlus, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { bookingsApi, resourcesApi } from '../services/endpoints';
import { useToast } from '../context/ToastContext';
import { getApiErrorMessage, RESOURCE_TYPE_LABELS } from '../utils/formatters';

function toLocalDateTimeInput(isoStr, fallbackOffsetHours = 24) {
  const d = isoStr ? new Date(isoStr) : new Date(Date.now() + fallbackOffsetHours * 3600 * 1000);
  if (Number.isNaN(d.getTime())) return '';
  if (!isoStr) d.setMinutes(0, 0, 0);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function BookingFormPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [resources, setResources] = useState([]);
  const [form, setForm] = useState({
    resourceId: searchParams.get('resourceId') || '',
    title: '',
    purpose: '',
    expectedAttendees: searchParams.get('attendees') || '10',
    startLocal: toLocalDateTimeInput(searchParams.get('startTime'), 24),
    endLocal: toLocalDateTimeInput(searchParams.get('endTime'), 25),
  });

  const [conflictStatus, setConflictStatus] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    resourcesApi
      .list()
      .then((data) => {
        const list = data.resources || [];
        setResources(list);
        setForm((prev) => ({
          ...prev,
          resourceId: prev.resourceId || list[0]?.id || '',
        }));
      })
      .catch((err) => setError(getApiErrorMessage(err)));
  }, []);

  const selectedResource = resources.find((r) => r.id === form.resourceId);

  const handleCheckConflict = async () => {
    setError('');
    setConflictStatus(null);
    if (!form.resourceId || !form.startLocal || !form.endLocal) return;

    const start = new Date(form.startLocal);
    const end = new Date(form.endLocal);
    if (end <= start) {
      setError('End time must be strictly after start time.');
      return;
    }

    try {
      const data = await bookingsApi.checkConflicts({
        resourceId: form.resourceId,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
      });
      setConflictStatus(data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.resourceId) {
      setError('Please select a resource.');
      return;
    }
    if (form.title.trim().length < 3) {
      setError('Booking title must be at least 3 characters.');
      return;
    }

    const start = new Date(form.startLocal);
    const end = new Date(form.endLocal);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      setError('End time must be strictly after start time.');
      return;
    }

    const attendees = Number(form.expectedAttendees);
    if (!Number.isInteger(attendees) || attendees < 1) {
      setError('Expected attendees must be at least 1.');
      return;
    }
    if (selectedResource && attendees > selectedResource.capacity) {
      setError(`Attendees (${attendees}) exceeds room capacity (${selectedResource.capacity}).`);
      return;
    }

    setSubmitting(true);
    try {
      const data = await bookingsApi.create({
        resourceId: form.resourceId,
        title: form.title.trim(),
        purpose: form.purpose.trim(),
        expectedAttendees: attendees,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
      });
      toast.success(
        data.booking.status === 'CONFIRMED'
          ? 'Booking confirmed immediately!'
          : 'Booking request submitted for admin approval.'
      );
      navigate('/bookings');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Create Resource Booking</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          All bookings are revalidated inside a PostgreSQL transaction to prevent double-booking.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5"
        noValidate
      >
        {error && (
          <div role="alert" className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="book-resource" className="block text-sm font-medium text-slate-700">
            Campus Resource
          </label>
          <select
            id="book-resource"
            value={form.resourceId}
            onChange={(e) => {
              setForm((p) => ({ ...p, resourceId: e.target.value }));
              setConflictStatus(null);
            }}
            className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
          >
            {resources.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} — {RESOURCE_TYPE_LABELS[r.type] || r.type} ({r.capacity} seats,{' '}
                {r.requiresApproval ? 'Approval Required' : 'Instant Confirm'})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="book-title" className="block text-sm font-medium text-slate-700">
            Event / Session Title
          </label>
          <input
            id="book-title"
            type="text"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g., CS302 Database Systems Workshop"
            className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="book-start" className="block text-sm font-medium text-slate-700">
              Start Date &amp; Time
            </label>
            <input
              id="book-start"
              type="datetime-local"
              value={form.startLocal}
              onChange={(e) => {
                setForm((p) => ({ ...p, startLocal: e.target.value }));
                setConflictStatus(null);
              }}
              className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label htmlFor="book-end" className="block text-sm font-medium text-slate-700">
              End Date &amp; Time
            </label>
            <input
              id="book-end"
              type="datetime-local"
              value={form.endLocal}
              onChange={(e) => {
                setForm((p) => ({ ...p, endLocal: e.target.value }));
                setConflictStatus(null);
              }}
              className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="book-attendees" className="block text-sm font-medium text-slate-700">
            Expected Attendees
            {selectedResource ? ` (Max ${selectedResource.capacity})` : ''}
          </label>
          <input
            id="book-attendees"
            type="number"
            min="1"
            value={form.expectedAttendees}
            onChange={(e) => setForm((p) => ({ ...p, expectedAttendees: e.target.value }))}
            className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        <div>
          <label htmlFor="book-purpose" className="block text-sm font-medium text-slate-700">
            Purpose / Notes
          </label>
          <textarea
            id="book-purpose"
            rows={3}
            value={form.purpose}
            onChange={(e) => setForm((p) => ({ ...p, purpose: e.target.value }))}
            placeholder="Describe your class, lab, or club event..."
            className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        {conflictStatus && (
          <div
            className={`p-3.5 rounded-xl border text-sm flex items-start gap-2.5 ${
              conflictStatus.hasConflict
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {conflictStatus.hasConflict ? (
              <>
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>
                  Conflict detected: {conflictStatus.conflictingBookings.length} confirmed booking(s)
                  overlap this window.
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                <span>Slot is currently free of confirmed conflicts.</span>
              </>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={handleCheckConflict}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            Check Slot Availability
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 disabled:opacity-60 transition"
          >
            <CalendarPlus className="w-4 h-4" />
            {submitting ? 'Submitting...' : 'Submit Booking'}
          </button>
        </div>
      </form>
    </div>
  );
}
