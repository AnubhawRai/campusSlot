import { Link } from 'react-router-dom';
import {
  GraduationCap,
  ShieldAlert,
  Sparkles,
  BarChart3,
  Clock,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const { isAuthenticated } = useAuth();

  const features = [
    {
      icon: ShieldAlert,
      title: 'Zero Double Bookings',
      desc: 'Half-open [start, end) interval overlap detection backed by PostgreSQL GiST exclusion constraints.',
    },
    {
      icon: Sparkles,
      title: 'AI Smart Resource Advisor',
      desc: 'Describe your class or event in plain English. Get ranked DB-verified rooms and conflict-free alternatives.',
    },
    {
      icon: Clock,
      title: 'Streamlined Approvals',
      desc: 'Instant confirmation for self-serve rooms and structured admin approval workflows for labs and auditoriums.',
    },
    {
      icon: BarChart3,
      title: 'Utilization Analytics',
      desc: 'Track room utilization, peak booking hours, cancellation rates, and immutable administrative audit logs.',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-600 text-white flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <span className="font-bold text-lg text-slate-900">
              CampusSlot <span className="text-brand-600">Pro</span>
            </span>
          </div>
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 transition"
              >
                Go to Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 transition"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24 text-center">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-50 text-brand-700 text-xs font-semibold border border-brand-100">
            <Sparkles className="w-3.5 h-3.5" />
            PostgreSQL Conflict Safety + AI Smart Advisor
          </span>
          <h1 className="mt-6 text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight max-w-3xl mx-auto">
            Smart Campus Resource Booking Without Scheduling Conflicts
          </h1>
          <p className="mt-5 text-lg text-slate-600 max-w-2xl mx-auto">
            Centralize classrooms, computer labs, seminar halls, and meeting rooms for students,
            faculty, and campus administrators—with database-enforced overlap prevention.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              to={isAuthenticated ? '/dashboard' : '/login'}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-brand-600 text-white font-semibold hover:bg-brand-700 shadow-sm transition"
            >
              {isAuthenticated ? 'Open Workspace' : 'Try Demo Accounts'}
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/resources"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-slate-200 text-slate-800 font-semibold hover:bg-slate-100 transition"
            >
              Browse Campus Resources
            </Link>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm"
              >
                <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="mt-4 text-base font-bold text-slate-900">{title}</h2>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-12 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Built for Every Campus Role</h3>
              <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Students: Search, AI Advisor &amp; Reservations
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Faculty: Academic Labs &amp; Lecture Scheduling
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Admins: Approvals, Audit Logs &amp; Analytics
                </span>
              </div>
            </div>
            <Link
              to="/register"
              className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition shrink-0"
            >
              Create Student Account
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
