import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { GraduationCap, LogIn, KeyRound, MailCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi } from '../services/endpoints';
import { getApiErrorMessage } from '../utils/formatters';

const DEMO_ACCOUNTS = [
  { label: 'Student Demo', email: 'student@campusslot.edu', role: 'STUDENT' },
  { label: 'Faculty Demo', email: 'faculty@campusslot.edu', role: 'FACULTY' },
  { label: 'Admin Demo', email: 'admin@campusslot.edu', role: 'ADMIN' },
];

export default function LoginPage() {
  const { login, loginWithOtp } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState('password'); // 'password' | 'otp'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpPreview, setDevOtpPreview] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const destination = location.state?.from?.pathname || '/dashboard';

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid university email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await login({ email: email.trim(), password });
      toast.success(`Welcome back, ${user.name}!`);
      navigate(destination, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid university email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.requestOtp(email.trim());
      setOtpSent(true);
      setDevOtpPreview(res.devOtp || '');
      toast.success(res.devOtp ? '6-digit OTP generated! Enter the code to sign in.' : res.message);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not generate OTP.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');

    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Please enter the 6-digit OTP code.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await loginWithOtp(email.trim(), otp.trim());
      toast.success(`Verified! Welcome back, ${user.name}.`);
      navigate(destination, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid or expired OTP.'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('CampusSlot@123');
    setError('');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <Link to="/" className="flex items-center justify-center gap-2.5 mb-8">
          <div className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center">
            <GraduationCap className="w-6 h-6" />
          </div>
          <span className="text-xl font-bold text-slate-900">
            CampusSlot <span className="text-brand-600">Pro</span>
          </span>
        </Link>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
          <h1 className="text-xl font-bold text-slate-900">Sign in to your account</h1>
          <p className="mt-1 text-sm text-slate-600">
            Access campus resources, bookings, and the AI Smart Advisor.
          </p>

          {/* Auth Mode Switcher */}
          <div className="mt-5 grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setMode('password');
                setError('');
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition ${
                mode === 'password'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Password Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('otp');
                setError('');
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition ${
                mode === 'otp'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Login with OTP
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          {mode === 'password' ? (
            <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4" noValidate>
              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
                  University Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@campusslot.edu"
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 disabled:opacity-60 transition"
              >
                <LogIn className="w-4 h-4" />
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          ) : (
            <form
              onSubmit={otpSent ? handleVerifyOtp : handleRequestOtp}
              className="mt-5 space-y-4"
              noValidate
            >
              <div>
                <label htmlFor="otp-email" className="block text-sm font-medium text-slate-700">
                  University Email
                </label>
                <input
                  id="otp-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setOtpSent(false);
                    setDevOtpPreview('');
                    setOtp('');
                  }}
                  placeholder="you@campusslot.edu"
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              {otpSent && (
                <>
                  {devOtpPreview ? (
                    <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 flex items-center justify-between gap-2">
                      <span>
                        Dev OTP Preview: <strong className="font-mono text-sm">{devOtpPreview}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setOtp(devOtpPreview)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-indigo-200 font-semibold text-brand-700 hover:bg-indigo-100"
                      >
                        Auto-fill
                      </button>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                      OTP generated. If no email provider is configured, set{' '}
                      <code className="font-mono">ALLOW_DEMO_OTP_PREVIEW=true</code> in backend env
                      variables for portfolio demo preview.
                    </div>
                  )}

                  <div>
                    <label htmlFor="otp-code" className="block text-sm font-medium text-slate-700">
                      6-Digit OTP Code
                    </label>
                    <input
                      id="otp-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter 6-digit code"
                      className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 disabled:opacity-60 transition"
              >
                {otpSent ? <MailCheck className="w-4 h-4" /> : <KeyRound className="w-4 h-4" />}
                {submitting
                  ? 'Please wait...'
                  : otpSent
                  ? 'Verify OTP & Sign In'
                  : 'Send 6-Digit OTP'}
              </button>

              {otpSent && (
                <button
                  type="button"
                  onClick={handleRequestOtp}
                  disabled={submitting}
                  className="w-full text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  Resend OTP Code
                </button>
              )}
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-slate-100">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Local Seed Demo Accounts
            </p>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => fillDemo(acc.email)}
                  className="px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-brand-50 hover:border-brand-200 text-xs font-medium text-slate-700 transition"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-slate-600">
            New student?{' '}
            <Link to="/register" className="font-semibold text-brand-600 hover:text-brand-700">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
