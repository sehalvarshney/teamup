import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Flame,
  HeartHandshake,
  MessageSquare,
  Users,
  UserCircle2,
  ShieldCheck,
  Flag,
  PlusCircle,
  LogOut,
  Wifi,
  WifiOff,
  Menu,
  X,
  AlertTriangle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { api } from '../services/api.js';
import { formatDate, getErrorMessage } from '../utils/formatters.js';

export function AppLayout({ children }) {
  const { user, logout, updateUserState } = useAuth();
  const { connected } = useSocket();
  const toast = useToast();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [acknowledgingWarnings, setAcknowledgingWarnings] = useState(false);

  const handleAcknowledgeWarnings = async () => {
    setAcknowledgingWarnings(true);
    try {
      const { data } = await api.post('/profile/me/warnings/acknowledge');
      if (data?.data?.user) {
        updateUserState(data.data.user);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setAcknowledgingWarnings(false);
    }
  };

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    navigate('/', { replace: true });
    await logout();
  };

  const navItems =
    user?.role === 'ADMIN'
      ? [
          { to: '/admin', label: 'Admin', icon: ShieldCheck },
          { to: '/admin/reports', label: 'Reports', icon: Flag },
          { to: '/events', label: 'Events', icon: Calendar },
          { to: '/profile', label: 'Profile', icon: UserCircle2 }
        ]
      : user?.role === 'ORGANISER'
      ? [
          { to: '/organiser/events', label: 'My Events', icon: Calendar },
          { to: '/organiser/events/new', label: 'Create Event', icon: PlusCircle },
          { to: '/events', label: 'All Events', icon: Flame },
          { to: '/profile', label: 'Profile', icon: UserCircle2 }
        ]
      : [
          { to: '/events', label: 'Events', icon: Calendar },
          { to: '/discover', label: 'Discover', icon: Flame },
          { to: '/matches', label: 'Matches', icon: HeartHandshake },
          { to: '/chat', label: 'Chat', icon: MessageSquare },
          { to: '/teams', label: 'Teams', icon: Users }
        ];

  const linkClass = ({ isActive }) =>
    `flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold transition ${
      isActive
        ? 'bg-coral-light text-coral'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to={user ? (user.role === 'ADMIN' ? '/admin' : '/events') : '/'} className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-coral to-indigoBrand flex items-center justify-center text-white font-extrabold text-lg shadow-sm">
              T
            </div>
            <span className="font-display text-xl font-extrabold tracking-tight text-slate-900">
              Team<span className="text-coral">Up</span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink key={item.to} to={item.to} className={linkClass}>
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2.5">
            {user && (
              <span
                title={connected ? 'Real-time connected' : 'Connecting...'}
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                  connected
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-100 text-slate-500 border-slate-200'
                }`}
              >
                {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                <span>{connected ? 'Live' : 'Offline'}</span>
              </span>
            )}

            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/profile"
                  className="flex items-center gap-2 px-2 py-1 rounded-xl hover:bg-slate-100 transition"
                >
                  <Avatar name={user.name} avatarUrl={user.avatarUrl} size="sm" />
                  <div className="hidden lg:block text-left">
                    <p className="text-xs font-bold text-slate-900 leading-tight">{user.name}</p>
                    <p className="text-[11px] text-slate-500 leading-tight">{user.role}</p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="px-3.5 py-2 rounded-xl text-sm font-semibold bg-coral text-white hover:bg-coral-hover shadow-sm"
                >
                  Sign up
                </Link>
              </div>
            )}

            {user && (
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="md:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100"
                aria-label="Toggle menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            )}
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && user && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={linkClass}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
            <NavLink
              to="/profile"
              onClick={() => setMobileMenuOpen(false)}
              className={linkClass}
            >
              <UserCircle2 className="w-4 h-4" />
              <span>Edit Profile</span>
            </NavLink>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-50"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        )}
      </header>

      {/* Page Body */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-7 pb-24 md:pb-10">
        {user?.unreadWarnings?.length > 0 && (
          <div
            role="alert"
            className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-5 shadow-sm"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <p className="text-sm font-extrabold text-amber-950">
                    Official Moderation Warning — Strike {user.warningCount} of{' '}
                    {user.maxWarningsBeforeBan || 3}
                  </p>
                  <ul className="space-y-1 text-xs text-amber-900">
                    {user.unreadWarnings.map((w, idx) => (
                      <li key={`${w.reportId || idx}-${w.issuedAt}`} className="leading-relaxed">
                        <span className="font-bold">[{w.reason}]</span> {w.message}{' '}
                        {w.issuedAt ? (
                          <span className="text-amber-700">({formatDate(w.issuedAt)})</span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                  <p className="text-[11px] font-semibold text-rose-700">
                    Reaching {user.maxWarningsBeforeBan || 3} warnings automatically suspends your
                    account.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={acknowledgingWarnings}
                onClick={handleAcknowledgeWarnings}
                className="shrink-0 self-start px-3.5 py-2 rounded-xl bg-amber-900 text-white text-xs font-bold hover:bg-amber-950 disabled:opacity-60 transition"
              >
                {acknowledgingWarnings ? 'Dismissing...' : 'I Understand, Dismiss'}
              </button>
            </div>
          </div>
        )}
        {children}
      </main>

      {/* Mobile Bottom Tab Bar (360px friendly) */}
      {user && (
        <nav
          aria-label="Mobile quick navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 px-1 py-1.5 flex items-center justify-around"
        >
          {navItems.slice(0, 5).map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center px-2 py-1 rounded-xl text-[11px] font-semibold min-w-0 ${
                    isActive ? 'text-coral' : 'text-slate-500'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                <span className="truncate mt-0.5">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      )}
    </div>
  );
}
