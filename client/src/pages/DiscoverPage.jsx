import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { X, Heart, RotateCcw, Flame, Calendar, Sparkles, Users } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { SwipeCard } from '../components/SwipeCard.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { DeckSkeleton } from '../components/Skeleton.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { MatchCelebrationModal } from '../components/MatchCelebrationModal.jsx';
import { ReportBlockModal } from '../components/ReportBlockModal.jsx';
import { api } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../utils/formatters.js';

function ScoreBreakdownPanel({ candidate, dailyUsed, dailyLimit, upNext }) {
  if (!candidate) return null;
  const { user, compatibility } = candidate;
  const breakdown = compatibility?.breakdown || {};
  const weighted = compatibility?.weighted || {};

  const metrics = [
    { label: 'Complementarity (40%)', pct: Math.round((breakdown.complementarity || 0) * 100), pts: weighted.complementarity ?? 0, max: 40, bar: 'bg-coral' },
    { label: 'Interests (20%)', pct: Math.round((breakdown.interests || 0) * 100), pts: weighted.interests ?? 0, max: 20, bar: 'bg-indigoBrand' },
    { label: 'Availability (20%)', pct: Math.round((breakdown.availability || 0) * 100), pts: weighted.availability ?? 0, max: 20, bar: 'bg-match' },
    { label: 'Experience (10%)', pct: Math.round((breakdown.experience || 0) * 100), pts: weighted.experience ?? 0, max: 10, bar: 'bg-amber-500' },
    { label: 'Proximity (10%)', pct: Math.round((breakdown.proximity || 0) * 100), pts: weighted.proximity ?? 0, max: 10, bar: 'bg-sky-500' }
  ];

  const quotaPct = Math.min(100, Math.round((dailyUsed / (dailyLimit || 100)) * 100));

  return (
    <aside className="hidden lg:flex flex-col gap-4 sticky top-24">
      {/* Live Compatibility Intelligence */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigoBrand flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              Match Intelligence
            </p>
            <h2 className="text-base font-extrabold text-slate-900 mt-0.5 truncate">
              {user.name} · {compatibility.totalScore}% Fit
            </h2>
          </div>
        </div>

        <div className="space-y-3">
          {metrics.map((m) => (
            <div key={m.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600">{m.label}</span>
                <span className="font-bold text-slate-800">
                  {m.pts}/{m.max} pts ({m.pct}%)
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full ${m.bar} transition-all duration-300`}
                  style={{ width: `${Math.max(4, m.pct)}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Daily Swipe Quota */}
        <div className="pt-3 border-t border-slate-100 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-500">Daily Swipe Quota</span>
            <span className="font-bold text-slate-800">
              {dailyUsed} / {dailyLimit}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigoBrand transition-all duration-300"
              style={{ width: `${quotaPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Up Next Preview */}
      {upNext.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-card p-5 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-coral" />
            Up Next in Deck
          </p>
          <div className="space-y-2.5">
            {upNext.map((item) => (
              <div
                key={item.user._id}
                className="flex items-center justify-between gap-2.5 rounded-2xl bg-slate-50 p-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={item.user.name} avatarUrl={item.user.avatarUrl} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{item.user.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {(item.user.roles || []).join(', ') || 'Builder'}
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold shrink-0">
                  {item.compatibility.totalScore}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}

export function DiscoverPage() {
  const { id: paramEventId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [joinedEvents, setJoinedEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState(paramEventId || '');
  const [deck, setDeck] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [swipeStatus, setSwipeStatus] = useState({ dailyUsed: 0, dailyLimit: 100, canUndoToday: true });
  const [matchedModal, setMatchedModal] = useState(null);
  const [safetyTarget, setSafetyTarget] = useState(null);
  const [exitDirection, setExitDirection] = useState('LIKE');

  const swipingRef = useRef(false);
  const loadingMoreRef = useRef(false);

  useEffect(() => {
    api
      .get('/events', { params: { joined: 'true' } })
      .then((res) => {
        const list = res.data.data.events || [];
        setJoinedEvents(list);
        if (!paramEventId && list.length > 0) {
          setSelectedEventId(list[0]._id);
        } else if (paramEventId) {
          setSelectedEventId(paramEventId);
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, [paramEventId]);

  const loadDeckAndStatus = useCallback(
    async (evId) => {
      if (!evId) return;
      setLoading(true);
      try {
        const [deckRes, statusRes] = await Promise.all([
          api.get(`/events/${evId}/deck`, { params: { page: 1, limit: 20 } }),
          api.get('/swipes/status')
        ]);
        setDeck(deckRes.data.data.items || []);
        setPage(1);
        setHasMore(Boolean(deckRes.data.data.pagination?.hasMore));
        setSwipeStatus(statusRes.data.data);
      } catch (err) {
        toast.error(getErrorMessage(err));
        setDeck([]);
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    if (selectedEventId) {
      loadDeckAndStatus(selectedEventId);
    }
  }, [selectedEventId, loadDeckAndStatus]);

  // Background pagination fetch when deck runs low
  useEffect(() => {
    if (!selectedEventId || !hasMore || deck.length > 4 || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    const nextPage = page + 1;

    api
      .get(`/events/${selectedEventId}/deck`, { params: { page: nextPage, limit: 20 } })
      .then((res) => {
        const nextItems = res.data.data.items || [];
        setDeck((prev) => {
          const existingIds = new Set(prev.map((p) => p.user._id));
          return [...prev, ...nextItems.filter((item) => !existingIds.has(item.user._id))];
        });
        setPage(nextPage);
        setHasMore(Boolean(res.data.data.pagination?.hasMore));
      })
      .catch(() => {})
      .finally(() => {
        loadingMoreRef.current = false;
      });
  }, [deck.length, hasMore, page, selectedEventId]);

  const currentCandidate = deck[0];

  const handleSwipe = useCallback(
    async (action) => {
      if (!currentCandidate || swipingRef.current || !selectedEventId) return;
      swipingRef.current = true;

      const swipedItem = currentCandidate;
      const targetId = swipedItem.user._id;

      // Flush exitDirection synchronously so AnimatePresence exit variant uses the exact direction immediately
      flushSync(() => {
        setExitDirection(action);
      });
      setDeck((prev) => prev.filter((item) => item.user._id !== targetId));

      try {
        const { data } = await api.post(`/events/${selectedEventId}/swipes`, {
          targetId,
          action
        });
        setSwipeStatus((prev) => ({
          ...prev,
          dailyUsed: data.data.dailyUsed ?? prev.dailyUsed + 1
        }));
        if (data.data.matched && data.data.match) {
          setMatchedModal(data.data.match);
        }
      } catch (err) {
        // Restore card if API rejected swipe (e.g. daily limit)
        setDeck((prev) => [swipedItem, ...prev]);
        toast.error(getErrorMessage(err));
      } finally {
        setTimeout(() => {
          swipingRef.current = false;
        }, 180);
      }
    },
    [currentCandidate, selectedEventId, toast]
  );

  const handleUndo = useCallback(async () => {
    if (!selectedEventId || swipingRef.current || !swipeStatus.canUndoToday) return;
    swipingRef.current = true;
    try {
      await api.post('/swipes/undo', { eventId: selectedEventId });
      toast.success('Undid your last PASS');
      await loadDeckAndStatus(selectedEventId);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      swipingRef.current = false;
    }
  }, [selectedEventId, swipeStatus.canUndoToday, loadDeckAndStatus, toast]);

  // Keyboard arrow & Z undo shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (safetyTarget || matchedModal) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSwipe('PASS');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSwipe('LIKE');
      } else if (e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSwipe, handleUndo, safetyTarget, matchedModal]);

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto space-y-5 overflow-x-clip">
        {/* Header + Event Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Discover Teammates
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Ranked by complementarity · Swipes today:{' '}
              <strong className="text-slate-800">
                {swipeStatus.dailyUsed}/{swipeStatus.dailyLimit}
              </strong>
            </p>
          </div>

          {joinedEvents.length > 0 && (
            <select
              aria-label="Select hackathon event"
              value={selectedEventId}
              onChange={(e) => {
                setSelectedEventId(e.target.value);
                navigate(`/events/${e.target.value}/discover`);
              }}
              className="w-full sm:w-auto sm:max-w-xs rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-indigoBrand"
            >
              {joinedEvents.map((ev) => (
                <option key={ev._id} value={ev._id}>
                  {ev.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {loading ? (
          <DeckSkeleton />
        ) : joinedEvents.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="Join a hackathon first"
            description="You must join at least one hackathon event before discovering teammates."
            action={
              <Link
                to="/events"
                className="inline-block px-5 py-2.5 rounded-xl bg-coral text-white text-sm font-bold hover:bg-coral-hover"
              >
                Browse Hackathons
              </Link>
            }
          />
        ) : deck.length === 0 ? (
          <EmptyState
            icon={Flame}
            title="You've seen everyone in this deck!"
            description="Check your mutual matches or undo your last PASS if you changed your mind."
            action={
              <div className="flex flex-wrap justify-center gap-2.5">
                <Link
                  to="/matches"
                  className="px-5 py-2.5 rounded-xl bg-indigoBrand text-white text-sm font-bold"
                >
                  View Matches
                </Link>
                {swipeStatus.canUndoToday && (
                  <button
                    type="button"
                    onClick={handleUndo}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
                  >
                    Undo Last PASS
                  </button>
                )}
              </div>
            }
          />
        ) : (
          <div className="grid lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Swipe Deck Column */}
            <div className="lg:col-span-7 w-full max-w-lg mx-auto lg:max-w-none">
              {/* Strictly Bounded Stage — Cards NEVER spill onto Action Buttons below */}
              <div className="relative w-full h-[460px] sm:h-[520px] lg:h-[540px] z-10 mb-5 sm:mb-6">
                <AnimatePresence custom={exitDirection} mode="sync">
                  {deck
                    .slice(0, 2)
                    .reverse()
                    .map((candidate, idx, arr) => {
                      const isTop = idx === arr.length - 1;
                      return (
                        <SwipeCard
                          key={candidate.user._id}
                          candidate={candidate}
                          isTop={isTop}
                          onSwipe={handleSwipe}
                          onReportClick={(u) => setSafetyTarget(u)}
                        />
                      );
                    })}
                </AnimatePresence>
              </div>

              {/* Dedicated Action Dock (elevated z-30 with clear separation) */}
              <div className="relative z-30 flex items-center justify-center gap-5 sm:gap-6 pt-1">
                <div className="flex flex-col items-center gap-1">
                  <button
                    type="button"
                    disabled={!swipeStatus.canUndoToday}
                    onClick={handleUndo}
                    title={swipeStatus.canUndoToday ? 'Undo last PASS (1/day)' : 'Daily undo already used'}
                    aria-label="Undo last pass"
                    className="w-12 h-12 rounded-full bg-white border border-slate-200 shadow-sm flex items-center justify-center text-amber-500 hover:bg-amber-50 hover:scale-105 active:scale-95 disabled:opacity-40 disabled:hover:scale-100 transition"
                  >
                    <RotateCcw className="w-5 h-5" />
                  </button>
                  <span className="text-[10px] font-semibold text-slate-400">Undo</span>
                </div>

                <div className="flex flex-col items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleSwipe('PASS')}
                    aria-label="Pass"
                    className="w-16 h-16 rounded-full bg-white border-2 border-pass/40 shadow-md flex items-center justify-center text-pass hover:bg-slate-100 hover:border-pass hover:scale-105 active:scale-95 transition"
                  >
                    <X className="w-8 h-8 stroke-[2.5]" />
                  </button>
                  <span className="text-[11px] font-bold text-slate-500">Pass</span>
                </div>

                <div className="flex flex-col items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleSwipe('LIKE')}
                    aria-label="Like"
                    className="w-16 h-16 rounded-full bg-coral shadow-lg shadow-coral/30 flex items-center justify-center text-white hover:bg-coral-hover hover:scale-105 active:scale-95 transition"
                  >
                    <Heart className="w-8 h-8 fill-current" />
                  </button>
                  <span className="text-[11px] font-bold text-coral">Like</span>
                </div>
              </div>

              <p className="hidden sm:block text-center text-xs text-slate-400 mt-3">
                Drag card or press{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border text-slate-600">←</kbd> PASS ·{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border text-slate-600">→</kbd> LIKE ·{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border text-slate-600">Z</kbd> Undo
              </p>
            </div>

            {/* Desktop Match Intelligence Sidebar */}
            <div className="lg:col-span-5">
              <ScoreBreakdownPanel
                candidate={currentCandidate}
                dailyUsed={swipeStatus.dailyUsed}
                dailyLimit={swipeStatus.dailyLimit}
                upNext={deck.slice(1, 3)}
              />
            </div>
          </div>
        )}
      </div>

      <MatchCelebrationModal match={matchedModal} onClose={() => setMatchedModal(null)} />
      <ReportBlockModal
        isOpen={Boolean(safetyTarget)}
        onClose={() => setSafetyTarget(null)}
        targetUser={safetyTarget}
        onBlocked={(blockedId) => setDeck((prev) => prev.filter((item) => item.user._id !== blockedId))}
      />
    </AppLayout>
  );
}
