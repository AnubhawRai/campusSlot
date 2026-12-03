import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, XCircle } from 'lucide-react';
import { bookingsApi } from '../services/endpoints';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../context/ToastContext';
import { formatTimeRange, getApiErrorMessage } from '../utils/formatters';

export default function BookingHistoryPage() {
  const toast = useToast();
  const [statusFilter, setStatusFilter] = useState('');
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancellingId, setCancellingId] = useState(null);

  const loadBookings = async (status = statusFilter) => {
    setLoading(true);
    setError('');
    try {
      const params = { scope: 'mine', limit: 50 };
      if (status) params.status = status;
      const data = await bookingsApi.list(params);
      setBookings(data.bookings || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBookings();
  }, [statusFilter]);

  const handleCancel = async (booking) => {
    setCancellingId(booking.id);
    try {
      await bookingsApi.cancel(booking.id, 'Cancelled by user');
      toast.success(`Cancelled "${booking.title}"`);
      loadBookings();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Booking History</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Track pending requests, confirmed slots, rejection notes, and cancellations.
          </p>
        </div>
        <Link
          to="/bookings/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 transition self-start"
        >
          <CalendarPlus className="w-4 h-4" />
          New Booking
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {['', 'PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED'].map((st) => (
          <button
            key={st || 'ALL'}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
              statusFilter === st
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {st || 'All Statuses'}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <p className="text-base font-semibold text-slate-800">No bookings found</p>
          <p className="text-sm text-slate-500 mt-1">
            Submit a new booking or ask the AI Smart Resource Advisor for a recommendation.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => {
            const canCancel =
              ['PENDING', 'CONFIRMED'].includes(b.status) && new Date(b.endTime) > new Date();
            return (
              <div
                key={b.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-base font-bold text-slate-900">{b.title}</h2>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="text-sm text-slate-600">
                    {b.resource?.name} · {b.resource?.building} · Attendees: {b.expectedAttendees}
                  </p>
                  <p className="text-xs font-medium text-slate-500">
                    {formatTimeRange(b.startTime, b.endTime)}
                  </p>
                  {b.rejectionReason && (
                    <p className="text-xs text-rose-600 mt-1">
                      Rejection reason: {b.rejectionReason}
                    </p>
                  )}
                  {b.cancellationReason && (
                    <p className="text-xs text-slate-500 mt-1">
                      Cancellation note: {b.cancellationReason}
                    </p>
                  )}
                </div>

                {canCancel && (
                  <button
                    type="button"
                    disabled={cancellingId === b.id}
                    onClick={() => handleCancel(b)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 bg-rose-50 hover:bg-rose-100 text-xs font-semibold transition self-start sm:self-center"
                  >
                    <XCircle className="w-4 h-4" />
                    {cancellingId === b.id ? 'Cancelling...' : 'Cancel Booking'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
