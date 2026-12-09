import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { OAuthButtons, getOAuthErrorMessage } from '../components/OAuthButtons.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../utils/formatters.js';

export function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'BUILDER'
  });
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
      const user = await register(form);
      toast.success(
        user.role === 'ORGANISER'
          ? 'Registered as Organiser! Admin approval is required before creating events.'
          : 'Welcome to TeamUp! Complete your builder profile.'
      );
      if (user.role === 'BUILDER') {
        navigate('/onboarding');
      } else {
        navigate('/organiser/events');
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
          <h1 className="text-2xl font-extrabold text-slate-900">Create your account</h1>
          <p className="text-sm text-slate-500 mt-1">Find complementary hackathon teammates</p>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {errorMsg}
          </div>
        )}

        <div className="mb-4">
          <OAuthButtons mode="register" role={form.role} />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="block text-sm font-semibold text-slate-700 mb-1">
              Full Name
            </label>
            <input
              id="reg-name"
              name="name"
              type="text"
              required
              minLength={2}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Aman Verma"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-coral focus:ring-2 focus:ring-coral/20 outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-sm font-semibold text-slate-700 mb-1">
              Email Address
            </label>
            <input
              id="reg-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@university.edu"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-coral focus:ring-2 focus:ring-coral/20 outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-sm font-semibold text-slate-700 mb-1">
              Password
            </label>
            <input
              id="reg-password"
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Min 8 chars, include a letter and number"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-coral focus:ring-2 focus:ring-coral/20 outline-none"
            />
          </div>

          <fieldset>
            <legend className="text-sm font-semibold text-slate-700 mb-1.5">Account Type</legend>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { value: 'BUILDER', title: 'Builder', sub: 'Find teammates & join teams' },
                { value: 'ORGANISER', title: 'Organiser', sub: 'Host hackathons (needs approval)' }
              ].map((opt) => (
                <label
                  key={opt.value}
                  className={`cursor-pointer rounded-xl border p-3 transition ${
                    form.role === opt.value
                      ? 'border-coral bg-coral-light/60'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="role"
                    value={opt.value}
                    checked={form.role === opt.value}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className="sr-only"
                  />
                  <p className="text-sm font-bold text-slate-900">{opt.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{opt.sub}</p>
                </label>
              ))}
            </div>
          </fieldset>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-coral hover:bg-coral-hover text-white font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
          >
            <UserPlus className="w-4 h-4" />
            <span>{submitting ? 'Creating account...' : 'Create Account'}</span>
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-indigoBrand hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
