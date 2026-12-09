import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { OAuthButtons, getOAuthErrorMessage } from '../components/OAuthButtons.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../utils/formatters.js';

const DEMO_ACCOUNTS =
  import.meta.env.VITE_USE_DUMMY_DATA === 'true'
    ? [
        { label: 'Builder (Aman)', email: 'aman@teamup.dev', pass: 'Builder@1234' },
        { label: 'Builder (Sara)', email: 'sara@teamup.dev', pass: 'Builder@1234' },
        { label: 'Organiser', email: 'organiser@teamup.dev', pass: 'Organiser@1234' },
        { label: 'Admin', email: 'admin@teamup.dev', pass: 'Admin@1234' }
      ]
    : [];

export function LoginPage() {
  const { login, useDummyData } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const oauthErr = searchParams.get('oauth_error');
    if (oauthErr) {
      setErrorMsg(getOAuthErrorMessage(oauthErr));
    }
  }, [searchParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const user = await login({ email, password });
      toast.success(`Welcome back, ${user.name}!`);
      if (user.role === 'ADMIN') {
        navigate('/admin');
      } else if (user.role === 'ORGANISER') {
        navigate('/organiser/events');
      } else if (!user.onboardingCompleted) {
        navigate('/onboarding');
      } else {
        navigate('/events');
      }
    } catch (err) {
      const msg = getErrorMessage(err);
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-card p-6 sm:p-8">
        <div className="text-center mb-6">
          <Link to="/" className="inline-flex items-center gap-2 mb-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-coral to-indigoBrand flex items-center justify-center text-white font-extrabold">
              T
            </div>
            <span className="font-display text-xl font-extrabold text-slate-900">
              Team<span className="text-coral">Up</span>
            </span>
          </Link>
          <h1 className="text-2xl font-extrabold text-slate-900">Welcome back</h1>
          <p className="text-sm text-slate-500 mt-1">Sign in to continue building your team</p>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {errorMsg}
          </div>
        )}

        <div className="mb-4">
          <OAuthButtons mode="login" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm font-semibold text-slate-700 mb-1">
              Email Address
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="aman@teamup.dev"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-coral focus:ring-2 focus:ring-coral/20 outline-none"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-semibold text-slate-700 mb-1">
              Password
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-coral focus:ring-2 focus:ring-coral/20 outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-coral hover:bg-coral-hover text-white font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
          >
            <LogIn className="w-4 h-4" />
            <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
          </button>
        </form>

        {useDummyData && DEMO_ACCOUNTS.length > 0 && (
          <div className="mt-6 pt-5 border-t border-slate-200">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
              Quick-Fill Demo Accounts
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.pass);
                  }}
                  className="text-left px-3 py-2 rounded-xl border border-slate-200 hover:border-indigoBrand hover:bg-indigoBrand-light/40 transition"
                >
                  <p className="text-xs font-bold text-slate-800">{acc.label}</p>
                  <p className="text-[11px] text-slate-500 truncate">{acc.email}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="mt-5 text-center text-sm text-slate-600">
          New to TeamUp?{' '}
          <Link to="/register" className="font-semibold text-indigoBrand hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
