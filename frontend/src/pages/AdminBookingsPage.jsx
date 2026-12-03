import { useEffect, useState } from 'react';
import { Check, X, Ban } from 'lucide-react';
import { bookingsApi } from '../services/endpoints';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../context/ToastContext';
import { formatTimeRange, getApiErrorMessage } from '../utils/formatters';

export default function AdminBookingsPage() {
  const toast = useToast();
  const [statusFilter, setStatusFilter] = useState('');
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const params = { scope: 'all', limit: 50 };
      if (statusFilter) params.status = statusFilter;
      const data = await bookingsApi.list(params);
      setBookings(data.bookings || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const handleApprove = async (id) => {
    try {
      await bookingsApi.approve(id);
      toast.success('Booking approved and confirmed');
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (rejectReason.trim().length < 3) {
      toast.error('Please enter a short rejection reason');
      return;
    }
    try {
      await bookingsApi.reject(rejectTarget.id, rejectReason.trim());
      toast.success('Booking rejected');
      setRejectTarget(null);
      setRejectReason('');
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleCancel = async (id) => {
    try {
      await bookingsApi.cancel(id, 'Cancelled by administrator');
      toast.success('Booking cancelled');
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Booking Management</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Review pending requests, enforce conflict-safe approvals, or cancel bookings.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {['', 'PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED'].map((st) => (
          <button
            key={st || 'ALL'}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border ${
              statusFilter === st
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {st || 'All'}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          No bookings match the selected filter.
        </div>
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <div
              key={b.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-base font-bold text-slate-900">{b.title}</h2>
                  <StatusBadge status={b.status} />
                </div>
                <p className="text-sm text-slate-600">
                  {b.resource?.name} · {b.user?.name} ({b.user?.role}) · Attendees:{' '}
                  {b.expectedAttendees}
                </p>
                <p className="text-xs font-medium text-slate-500">
                  {formatTimeRange(b.startTime, b.endTime)}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {b.status === 'PENDING' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleApprove(b.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejectTarget(b)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </>
                )}
                {['PENDING', 'CONFIRMED'].includes(b.status) && (
                  <button
                    type="button"
                    onClick={() => handleCancel(b.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleRejectSubmit}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-bold text-slate-900">Reject Booking Request</h3>
            <p className="text-sm text-slate-600">
              Provide a reason for rejecting <strong>{rejectTarget.title}</strong>:
            </p>
            <textarea
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., Reserved for semester practical exams"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectReason('');
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
