import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  Clock,
  Building2,
  Sparkles,
  ShieldAlert,
  ArrowRight,
  BookOpen,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { bookingsApi, resourcesApi, analyticsApi } from '../services/endpoints';
import StatusBadge from '../components/StatusBadge';
import { formatTimeRange, getApiErrorMessage } from '../utils/formatters';

export default function DashboardPage() {
  const { user } = useAuth();
  const [myBookings, setMyBookings] = useState([]);
  const [resources, setResources] = useState([]);
  const [adminOverview, setAdminOverview] = useState(null);
  const [pendingQueue, setPendingQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [bData, rData] = await Promise.all([
          bookingsApi.list({ scope: 'mine', limit: 10 }),
          resourcesApi.list(),
        ]);

        if (!active) return;
        setMyBookings(bData.bookings || []);
        setResources(rData.resources || []);

        if (user?.role === 'ADMIN') {
          const [overviewData, pendingData] = await Promise.all([
            analyticsApi.overview(14),
            bookingsApi.list({ scope: 'all', status: 'PENDING', limit: 5 }),
          ]);
          if (!active) return;
          setAdminOverview(overviewData);
          setPendingQueue(pendingData.bookings || []);
        }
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
  }, [user?.role]);

  const confirmedCount = myBookings.filter((b) => b.status === 'CONFIRMED').length;
  const pendingCount = myBookings.filter((b) => b.status === 'PENDING').length;

  const roleHeadline =
    user?.role === 'ADMIN'
      ? 'Administrator Operations Center'
      : user?.role === 'FACULTY'
      ? 'Faculty Academic Scheduling Workspace'
      : 'Student Campus Resource Dashboard';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Welcome, {user?.name}</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {roleHeadline} {user?.department ? `· ${user.department}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/advisor"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 transition"
          >
            <Sparkles className="w-4 h-4" />
            Ask AI Advisor
          </Link>
          <Link
            to="/bookings/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm font-semibold hover:bg-slate-100 transition"
          >
            New Booking
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      {user?.role === 'ADMIN' && adminOverview ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Pending Approvals"
            value={adminOverview.summary.PENDING}
            icon={Clock}
            tone="amber"
          />
          <StatCard
            label="Confirmed Bookings"
            value={adminOverview.summary.CONFIRMED}
            icon={CalendarCheck}
            tone="emerald"
          />
          <StatCard
            label="Active Resources"
            value={adminOverview.summary.activeResources}
            icon={Building2}
            tone="indigo"
          />
          <StatCard
            label="14-Day Utilization"
            value={`${adminOverview.summary.overallUtilizationPct}%`}
            icon={ShieldAlert}
            tone="slate"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="Confirmed Bookings" value={confirmedCount} icon={CalendarCheck} tone="emerald" />
          <StatCard label="Pending Requests" value={pendingCount} icon={Clock} tone="amber" />
          <StatCard label="Available Campus Spaces" value={resources.length} icon={Building2} tone="indigo" />
        </div>
      )}

      {user?.role === 'FACULTY' && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <BookOpen className="w-5 h-5 text-brand-600 mt-0.5 shrink-0" />
            <div>
              <h2 className="font-semibold text-slate-900">Academic Activity &amp; Lab Scheduling</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Reserve computer labs, tiered lecture halls, or seminar spaces for courses, exams,
                and department workshops.
              </p>
            </div>
          </div>
          <Link
            to="/resources?type=COMPUTER_LAB"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 shrink-0"
          >
            Browse Labs
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      {/* Admin Pending Queue */}
      {user?.role === 'ADMIN' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900">Pending Approval Queue</h2>
            <Link to="/admin/bookings" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
              Review all →
            </Link>
          </div>
          {loading ? (
            <p className="text-sm text-slate-500 py-4">Loading queue...</p>
          ) : pendingQueue.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">All booking requests have been reviewed.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingQueue.map((b) => (
                <div key={b.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{b.title}</p>
                    <p className="text-xs text-slate-500">
                      {b.resource?.name} · Requested by {b.user?.name} ({b.user?.role}) ·{' '}
                      {formatTimeRange(b.startTime, b.endTime)}
                    </p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Recent Bookings */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900">Your Recent Bookings</h2>
          <Link to="/bookings" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
            View history →
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : myBookings.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-sm text-slate-600">You have not made any bookings yet.</p>
            <Link
              to="/resources"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
            >
              Find an available room
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {myBookings.slice(0, 5).map((b) => (
              <div key={b.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{b.title}</p>
                  <p className="text-xs text-slate-500">
                    {b.resource?.name} ({b.resource?.building}) · {formatTimeRange(b.startTime, b.endTime)}
                  </p>
                </div>
                <StatusBadge status={b.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, tone }) {
  const toneClasses = {
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    indigo: 'bg-brand-50 text-brand-600',
    slate: 'bg-slate-100 text-slate-700',
  };
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
      <div>
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
      </div>
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${toneClasses[tone]}`}>
        <Icon className="w-5 h-5" />
      </div>
    </div>
  );
}
