import { Link } from 'react-router-dom';
import {
  Flame,
  Sparkles,
  MessageSquare,
  Users,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  Code2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      {/* Navbar */}
      <header className="bg-white/90 backdrop-blur border-b border-slate-200/80 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-coral to-indigoBrand flex items-center justify-center text-white font-extrabold text-lg">
              T
            </div>
            <span className="font-display text-xl font-extrabold text-slate-900">
              Team<span className="text-coral">Up</span>
            </span>
          </Link>
          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                to={user.role === 'ADMIN' ? '/admin' : '/events'}
                className="px-4 py-2 rounded-xl bg-indigoBrand text-white text-sm font-semibold hover:bg-indigoBrand-hover"
              >
                Go to Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-xl bg-coral text-white text-sm font-semibold hover:bg-coral-hover shadow-sm"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-20 grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-coral-light text-coral text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            Built for Hackathon Builders
          </span>
          <h1 className="mt-5 text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.1]">
            Find teammates who{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-coral to-indigoBrand">
              complement
            </span>{' '}
            your stack.
          </h1>
          <p className="mt-5 text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
            Stop forming unbalanced teams at the last minute. TeamUp scores builders on complementary roles, shared themes, overlapping availability, and experience balance—then lets you swipe, match, chat in real time, and lock in your squad.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row gap-3">
            <Link
              to={user ? '/events' : '/register'}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-coral hover:bg-coral-hover text-white font-bold text-base shadow-lg shadow-coral/25 transition"
            >
              <span>{user ? 'Explore Hackathons' : 'Start Matching Free'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/events"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 font-bold text-base transition"
            >
              Browse Live Events
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-3 gap-4 max-w-md pt-6 border-t border-slate-200">
            <div>
              <p className="text-2xl font-extrabold text-slate-900">40%</p>
              <p className="text-xs text-slate-500">Complementarity weight</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-slate-900">100%</p>
              <p className="text-xs text-slate-500">Mutual match privacy</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-slate-900">Real-Time</p>
              <p className="text-xs text-slate-500">Socket.io team chat</p>
            </div>
          </div>
        </div>

        {/* Preview Card */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-deck p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-indigoBrand text-white font-bold flex items-center justify-center">
                SR
              </div>
              <div>
                <h2 className="font-bold text-slate-900">Sara Rao</h2>
                <p className="text-xs text-slate-500">Backend & Distributed Systems</p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-sm font-bold">
              89% Match
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-bold text-slate-500 uppercase">Performs</p>
              <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold">
                BACKEND
              </span>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-bold text-slate-500 uppercase">Needs</p>
              <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700 text-xs font-semibold">
                FRONTEND
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-indigoBrand-light/70 border border-indigo-100 p-4 space-y-1.5">
            <p className="text-xs font-bold text-indigoBrand uppercase tracking-wide">
              Transparent Score Breakdown
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <CheckCircle2 className="w-4 h-4 text-match" />
              <span>Covers your BACKEND requirement</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <CheckCircle2 className="w-4 h-4 text-match" />
              <span>You cover her FRONTEND requirement</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <CheckCircle2 className="w-4 h-4 text-match" />
              <span>Both interested in AI &amp; overlap on evenings</span>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="bg-white border-t border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 text-center">
            Everything you need from discovery to demo day
          </h2>
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: Flame,
                color: 'text-coral bg-coral-light',
                title: 'Ranked Swipe Deck',
                desc: 'Discover event participants ranked by complementary roles, availability, and interests.'
              },
              {
                icon: MessageSquare,
                color: 'text-indigoBrand bg-indigoBrand-light',
                title: 'Mutual-Only Chat',
                desc: 'Contact links and Socket.io chat with typing & read receipts unlock only after mutual LIKE.'
              },
              {
                icon: Users,
                color: 'text-emerald-600 bg-emerald-50',
                title: 'Atomic Team Builder',
                desc: 'Create teams, invite matches, transfer captaincy, and enforce event team-size limits.'
              },
              {
                icon: ShieldCheck,
                color: 'text-amber-600 bg-amber-50',
                title: 'Safety & Moderation',
                desc: 'Instant block protection, report moderation queue, and verified hackathon organisers.'
              }
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="rounded-2xl border border-slate-200 p-5 bg-surface/50">
                  <div className={`w-10 h-10 rounded-xl ${f.color} flex items-center justify-center mb-3`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-slate-900">{f.title}</h3>
                  <p className="text-sm text-slate-600 mt-1.5">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-surface py-6 text-center text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Code2 className="w-4 h-4 text-coral" />
          TeamUp — Hackathon Teammate Matching Platform
        </span>
      </footer>
    </div>
  );
}
