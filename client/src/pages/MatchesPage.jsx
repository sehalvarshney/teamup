import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  HeartHandshake,
  MessageSquare,
  Github,
  Linkedin,
  Globe,
  Mail,
  ExternalLink,
  Search,
  LayoutGrid,
  List,
  ShieldAlert,
  GraduationCap,
  MapPin,
  Sparkles,
  Flame,
  SlidersHorizontal
} from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { RoleBadge } from '../components/RoleBadge.jsx';
import { CardSkeleton } from '../components/Skeleton.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { ReportBlockModal } from '../components/ReportBlockModal.jsx';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatTime, getErrorMessage, safeExternalUrl } from '../utils/formatters.js';

function ContactLinks({ user }) {
  const github = safeExternalUrl(user?.githubUrl);
  const linkedin = safeExternalUrl(user?.linkedinUrl);
  const portfolio = safeExternalUrl(user?.portfolioUrl);
  const hasAny = github || linkedin || portfolio || user?.email;
  if (!hasAny) return null;

  return (
    <div className="flex flex-wrap gap-1.5">
      {github && (
        <a
          href={github}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold transition"
        >
          <Github className="w-3.5 h-3.5 shrink-0" />
          <span>GitHub</span>
        </a>
      )}
      {linkedin && (
        <a
          href={linkedin}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-[11px] font-semibold transition"
        >
          <Linkedin className="w-3.5 h-3.5 shrink-0" />
          <span>LinkedIn</span>
        </a>
      )}
      {portfolio && (
        <a
          href={portfolio}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigoBrand-light hover:bg-indigo-100 text-indigoBrand text-[11px] font-semibold transition"
        >
          <Globe className="w-3.5 h-3.5 shrink-0" />
          <span>Portfolio</span>
        </a>
      )}
      {user.email && (
        <a
          href={`mailto:${user.email}`}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition max-w-full"
          title={user.email}
        >
          <Mail className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate max-w-[140px] sm:max-w-[170px]">{user.email}</span>
        </a>
      )}
    </div>
  );
}

function CompatibilityMiniBars({ breakdown }) {
  if (!breakdown) return null;
  const items = [
    { label: 'Complement', val: Math.round((breakdown.complementarity || 0) * 100), bar: 'bg-coral' },
    { label: 'Interests', val: Math.round((breakdown.interests || 0) * 100), bar: 'bg-indigoBrand' },
    { label: 'Avail.', val: Math.round((breakdown.availability || 0) * 100), bar: 'bg-match' }
  ];

  return (
    <div className="grid grid-cols-3 gap-2 pt-1">
      {items.map((item) => (
        <div key={item.label} className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500">
            <span className="truncate">{item.label}</span>
            <span className="text-slate-700">{item.val}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full ${item.bar}`}
              style={{ width: `${Math.min(100, Math.max(4, item.val))}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MatchesPage() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();

  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState('ALL');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [sortBy, setSortBy] = useState('RECENT');
  const [viewMode, setViewMode] = useState('GRID');
  const [safetyTarget, setSafetyTarget] = useState(null);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/matches');
      setMatches(data.data.matches || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  useEffect(() => {
    if (!socket) return;
    const onRefresh = () => loadMatches();
    const onMessage = (msg) => {
      setMatches((prev) =>
        prev.map((m) => {
          if (String(m._id) !== String(msg.matchId)) return m;
          const isFromOther = String(msg.senderId) !== String(user?._id);
          return {
            ...m,
            lastMessageAt: msg.createdAt || new Date().toISOString(),
            lastMessagePreview: String(msg.content || '').slice(0, 120),
            unreadCount: isFromOther ? (m.unreadCount || 0) + 1 : m.unreadCount
          };
        })
      );
    };

    socket.on('match:new', onRefresh);
    socket.on('match:closed', onRefresh);
    socket.on('chat:message', onMessage);

    return () => {
      socket.off('match:new', onRefresh);
      socket.off('match:closed', onRefresh);
      socket.off('chat:message', onMessage);
    };
  }, [socket, loadMatches, user?._id]);

  // Unique events present in matches
  const eventOptions = useMemo(() => {
    const map = new Map();
    for (const m of matches) {
      if (m.event?._id && !map.has(String(m.event._id))) {
        map.set(String(m.event._id), m.event.name);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [matches]);

  // Summary metrics
  const stats = useMemo(() => {
    const total = matches.length;
    const unreadChats = matches.filter((m) => (m.unreadCount || 0) > 0).length;
    const avgScore =
      total > 0
        ? Math.round(matches.reduce((acc, m) => acc + (m.compatibilityScore || 0), 0) / total)
        : 0;
    return { total, unreadChats, avgScore };
  }, [matches]);

  // Filtered & sorted matches
  const filteredMatches = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = matches.filter((m) => {
      if (eventFilter !== 'ALL' && String(m.event?._id) !== eventFilter) {
        return false;
      }
      if (unreadOnly && !(m.unreadCount > 0)) {
        return false;
      }
      if (!q) return true;

      const other = m.otherUser || {};
      const haystack = [
        other.name,
        other.headline,
        other.college,
        other.city,
        m.event?.name,
        ...(other.roles || []),
        ...(other.skills || []).map((s) => s.name)
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });

    const sorted = [...list];
    if (sortBy === 'SCORE') {
      sorted.sort((a, b) => (b.compatibilityScore || 0) - (a.compatibilityScore || 0));
    } else if (sortBy === 'UNREAD') {
      sorted.sort((a, b) => (b.unreadCount || 0) - (a.unreadCount || 0));
    } else {
      sorted.sort(
        (a, b) =>
          new Date(b.lastMessageAt || b.createdAt).getTime() -
          new Date(a.lastMessageAt || a.createdAt).getTime()
      );
    }
    return sorted;
  }, [matches, eventFilter, unreadOnly, search, sortBy]);

  const clearFilters = () => {
    setSearch('');
    setEventFilter('ALL');
    setUnreadOnly(false);
    setSortBy('RECENT');
  };

  const hasActiveFilters = Boolean(search.trim() || eventFilter !== 'ALL' || unreadOnly);

  return (
    <AppLayout>
      <div className="space-y-5 sm:space-y-6">
        {/* Header + Stats */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Your Mutual Matches
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Contact links and real-time chat are unlocked for every mutual match.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            {/* Compact Stat Pills (responsive across 360px -> desktop) */}
            <div className="grid grid-cols-3 gap-2 w-full sm:w-auto">
              <div className="bg-white rounded-xl border border-slate-200 px-3 py-2 text-center sm:text-left">
                <p className="text-[10px] font-bold uppercase text-slate-400">Matches</p>
                <p className="text-sm sm:text-base font-extrabold text-slate-900">{stats.total}</p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 px-3 py-2 text-center sm:text-left">
                <p className="text-[10px] font-bold uppercase text-slate-400">Unread</p>
                <p className="text-sm sm:text-base font-extrabold text-coral">{stats.unreadChats}</p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 px-3 py-2 text-center sm:text-left">
                <p className="text-[10px] font-bold uppercase text-slate-400">Avg Fit</p>
                <p className="text-sm sm:text-base font-extrabold text-emerald-600">
                  {stats.avgScore}%
                </p>
              </div>
            </div>

            <Link
              to="/discover"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-coral text-white text-xs font-bold hover:bg-coral-hover shadow-sm transition"
            >
              <Flame className="w-4 h-4" />
              <span>Discover More</span>
            </Link>
          </div>
        </div>

        {/* Device-Adaptive Filter, Search, Sort & Layout Controls */}
        {matches.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <search className="flex-1 min-w-0">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search matches by name, role, skill, or college..."
                    aria-label="Search matches"
                    className="w-full rounded-xl border border-slate-300 bg-surface/50 pl-9 pr-3 py-2.5 text-sm outline-none focus:border-indigoBrand focus:bg-white transition"
                  />
                </div>
              </search>

              <div className="flex items-center gap-2 shrink-0">
                <div className="relative flex-1 sm:flex-initial">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    aria-label="Sort matches"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="w-full sm:w-auto rounded-xl border border-slate-300 bg-white pl-8 pr-3 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-indigoBrand"
                  >
                    <option value="RECENT">Recent Activity</option>
                    <option value="SCORE">Highest Match %</option>
                    <option value="UNREAD">Unread First</option>
                  </select>
                </div>

                {/* Grid / List View Switcher for Tablet & Desktop */}
                <div
                  className="hidden md:inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-1"
                  role="group"
                  aria-label="View mode"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('GRID')}
                    className={`p-1.5 rounded-lg transition ${
                      viewMode === 'GRID'
                        ? 'bg-white text-indigoBrand shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                    title="Grid view"
                    aria-label="Grid view"
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('LIST')}
                    className={`p-1.5 rounded-lg transition ${
                      viewMode === 'LIST'
                        ? 'bg-white text-indigoBrand shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                    title="List view"
                    aria-label="List view"
                  >
                    <List className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Horizontally scrollable filter pills on 360px mobile, wrap on desktop */}
            <div className="flex items-center gap-2 overflow-x-auto sm:flex-wrap no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => setEventFilter('ALL')}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                  eventFilter === 'ALL'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                All Events ({matches.length})
              </button>

              {eventOptions.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setEventFilter(ev.id)}
                  className={`shrink-0 max-w-[200px] truncate px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                    eventFilter === ev.id
                      ? 'bg-indigoBrand text-white border-indigoBrand'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {ev.name}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setUnreadOnly((v) => !v)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                  unreadOnly
                    ? 'bg-coral text-white border-coral'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Unread Only ({stats.unreadChats})
              </button>
            </div>
          </div>
        )}

        {/* Matches Content */}
        {loading ? (
          <CardSkeleton count={3} />
        ) : matches.length === 0 ? (
          <EmptyState
            icon={HeartHandshake}
            title="No mutual matches yet"
            description="Swipe right on builders in a hackathon deck. When they like you back, you'll match here!"
            action={
              <Link
                to="/discover"
                className="inline-block px-5 py-2.5 rounded-xl bg-coral text-white text-sm font-bold"
              >
                Start Discovering
              </Link>
            }
          />
        ) : filteredMatches.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No matches fit your current filters"
            description="Try clearing your search or switching back to All Events."
            action={
              hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="px-4 py-2 rounded-xl bg-indigoBrand text-white text-xs font-bold"
                >
                  Clear Filters
                </button>
              )
            }
          />
        ) : viewMode === 'LIST' ? (
          /* Desktop / Tablet Scannable List View */
          <div className="bg-white rounded-2xl border border-slate-200 shadow-card divide-y divide-slate-100 overflow-hidden">
            {filteredMatches.map((m) => {
              const other = m.otherUser || {};
              return (
                <div
                  key={m._id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-surface/60 transition"
                >
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                    <div className="relative shrink-0">
                      <Avatar name={other.name} avatarUrl={other.avatarUrl} size="md" />
                      {m.unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-coral text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                          {m.unreadCount}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/users/${other._id}`}
                          className="font-bold text-slate-900 hover:text-indigoBrand inline-flex items-center gap-1 truncate"
                        >
                          <span>{other.name}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </Link>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                          {m.compatibilityScore}% Match
                        </span>
                        <span className="text-xs text-slate-500 truncate">{m.event?.name}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {(other.roles || []).slice(0, 3).map((r) => (
                          <RoleBadge key={r} role={r} size="xs" />
                        ))}
                        {m.lastMessagePreview && (
                          <span className="text-xs text-slate-500 truncate max-w-md">
                            · &ldquo;{m.lastMessagePreview}&rdquo;
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <ContactLinks user={other} />
                    <Link
                      to={`/chat/${m._id}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigoBrand hover:bg-indigoBrand-hover text-white text-xs font-bold transition"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>Chat</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setSafetyTarget(other)}
                      className="p-2 rounded-xl border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-200 transition"
                      title="Report or Block"
                      aria-label={`Safety actions for ${other.name}`}
                    >
                      <ShieldAlert className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Responsive Card Grid (1 col @ 360px, 2 cols @ Tablet, 3 cols @ Desktop) */
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
            {filteredMatches.map((m) => {
              const other = m.otherUser || {};
              const roles = other.roles || [];
              const skills = other.skills || [];

              return (
                <article
                  key={m._id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-card hover:border-indigoBrand/40 hover:shadow-md p-4 sm:p-5 flex flex-col justify-between gap-4 transition min-w-0"
                >
                  <div className="space-y-3 min-w-0">
                    {/* Top Row */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          <Avatar name={other.name} avatarUrl={other.avatarUrl} size="md" />
                          {m.unreadCount > 0 && (
                            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-coral text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                              {m.unreadCount}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link
                            to={`/users/${other._id}`}
                            className="font-bold text-slate-900 hover:text-indigoBrand flex items-center gap-1 min-w-0"
                          >
                            <span className="truncate">{other.name}</span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                          </Link>
                          <p className="text-xs text-slate-500 truncate">{m.event?.name}</p>
                        </div>
                      </div>

                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold shrink-0">
                        <Sparkles className="w-3 h-3" />
                        {m.compatibilityScore}%
                      </span>
                    </div>

                    {/* Headline & Location */}
                    <div className="space-y-1.5">
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {other.headline || 'Ready to collaborate on a winning build'}
                      </p>
                      {(other.college || other.city) && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                          {other.college && (
                            <span className="inline-flex items-center gap-1 truncate max-w-full">
                              <GraduationCap className="w-3.5 h-3.5 text-indigoBrand shrink-0" />
                              <span className="truncate">{other.college}</span>
                            </span>
                          )}
                          {other.city && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-coral shrink-0" />
                              <span>{other.city}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Roles + Overflow Pill */}
                    {roles.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {roles.slice(0, 3).map((r) => (
                          <RoleBadge key={r} role={r} size="xs" />
                        ))}
                        {roles.length > 3 && (
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                            +{roles.length - 3}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Top Skills */}
                    {skills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {skills.slice(0, 3).map((sk, idx) => (
                          <span
                            key={`${sk.name}-${idx}`}
                            className="px-2 py-0.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-medium text-slate-700"
                          >
                            {sk.name} · {sk.level}/5
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Compatibility Breakdown Mini-Bars */}
                    <CompatibilityMiniBars breakdown={m.compatibilityBreakdown} />

                    {/* Last Message Preview */}
                    <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2 flex items-center justify-between gap-2 min-w-0">
                      <p className="text-xs text-slate-600 truncate">
                        {m.lastMessagePreview
                          ? `"${m.lastMessagePreview}"`
                          : 'New mutual match — break the ice!'}
                      </p>
                      {m.lastMessageAt && (
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {formatTime(m.lastMessageAt)}
                        </span>
                      )}
                    </div>

                    {/* Unlocked Contact Links */}
                    <ContactLinks user={other} />
                  </div>

                  {/* Touch-Friendly Action Footer (44px min height on mobile) */}
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <Link
                      to={`/chat/${m._id}`}
                      className="flex-1 min-h-[42px] py-2 px-3.5 rounded-xl bg-indigoBrand hover:bg-indigoBrand-hover text-white text-xs font-bold flex items-center justify-center gap-2 transition"
                    >
                      <MessageSquare className="w-4 h-4 shrink-0" />
                      <span>Open Chat</span>
                      {m.unreadCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-coral text-white text-[10px]">
                          {m.unreadCount}
                        </span>
                      )}
                    </Link>

                    <Link
                      to={`/users/${other._id}`}
                      className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-center transition"
                    >
                      Profile
                    </Link>

                    <button
                      type="button"
                      onClick={() => setSafetyTarget(other)}
                      className="min-h-[42px] min-w-[42px] rounded-xl border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 flex items-center justify-center transition"
                      title="Report or Block"
                      aria-label={`Report or block ${other.name}`}
                    >
                      <ShieldAlert className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <ReportBlockModal
        isOpen={Boolean(safetyTarget)}
        onClose={() => setSafetyTarget(null)}
        targetUser={safetyTarget}
        onBlocked={(blockedId) =>
          setMatches((prev) => prev.filter((m) => String(m.otherUser?._id) !== String(blockedId)))
        }
      />
    </AppLayout>
  );
}
