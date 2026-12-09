import { motion, useMotionValue, useTransform } from 'framer-motion';
import {
  MapPin,
  GraduationCap,
  Clock,
  Sparkles,
  CheckCircle2,
  ShieldAlert,
  ExternalLink
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar } from './Avatar.jsx';
import { RoleBadge } from './RoleBadge.jsx';
import { formatSlotLabel } from '../utils/formatters.js';

const cardVariants = {
  enter: {
    scale: 0.94,
    y: 16,
    opacity: 0
  },
  center: (isTop) => ({
    scale: isTop ? 1 : 0.95,
    y: isTop ? 0 : 12,
    opacity: isTop ? 1 : 0.65,
    x: 0,
    rotate: 0,
    transition: {
      type: 'spring',
      stiffness: 340,
      damping: 28,
      mass: 0.85
    }
  }),
  exit: (dir) => ({
    x: dir === 'LIKE' ? 460 : -460,
    y: 18,
    rotate: dir === 'LIKE' ? 18 : -18,
    opacity: 0,
    scale: 0.94,
    pointerEvents: 'none',
    transition: {
      duration: 0.28,
      ease: [0.22, 1, 0.36, 1]
    }
  })
};

export function SwipeCard({ candidate, isTop, onSwipe, onReportClick }) {
  const { user, compatibility } = candidate;
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 0, 240], [-14, 0, 14]);
  const likeOpacity = useTransform(x, [28, 110], [0, 1]);
  const passOpacity = useTransform(x, [-110, -28], [1, 0]);
  const borderColor = useTransform(
    x,
    [-120, 0, 120],
    ['rgba(148, 163, 184, 0.9)', 'rgba(226, 232, 240, 0.9)', 'rgba(34, 197, 94, 0.9)']
  );

  const score = compatibility?.totalScore ?? 0;
  const scoreBadgeClass =
    score >= 75
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : score >= 55
      ? 'bg-indigoBrand-light text-indigoBrand border-indigo-200'
      : 'bg-amber-50 text-amber-700 border-amber-200';

  const handleDragEnd = (_event, info) => {
    if (!isTop) return;
    if (info.offset.x > 105 || info.velocity.x > 480) {
      onSwipe('LIKE');
    } else if (info.offset.x < -105 || info.velocity.x < -480) {
      onSwipe('PASS');
    }
  };

  return (
    <motion.div
      variants={cardVariants}
      initial="enter"
      animate="center"
      exit="exit"
      custom={isTop}
      style={isTop ? { x, rotate, borderColor } : undefined}
      drag={isTop ? 'x' : false}
      dragDirectionLock
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.75}
      dragTransition={{ bounceStiffness: 420, bounceDamping: 28 }}
      onDragEnd={handleDragEnd}
      className={`absolute inset-0 flex flex-col overflow-hidden bg-white rounded-3xl border-2 shadow-deck select-none will-change-transform ${
        isTop
          ? 'cursor-grab active:cursor-grabbing z-20'
          : 'pointer-events-none z-10 border-slate-200/80'
      }`}
    >
      {isTop && (
        <>
          <motion.div
            style={{ opacity: likeOpacity }}
            className="pointer-events-none absolute top-5 left-5 z-30 border-4 border-match text-match font-extrabold text-lg sm:text-xl px-3 py-1 rounded-xl -rotate-12 bg-white/95 shadow-sm"
          >
            LIKE
          </motion.div>
          <motion.div
            style={{ opacity: passOpacity }}
            className="pointer-events-none absolute top-5 right-5 z-30 border-4 border-pass text-pass font-extrabold text-lg sm:text-xl px-3 py-1 rounded-xl rotate-12 bg-white/95 shadow-sm"
          >
            PASS
          </motion.div>
        </>
      )}

      {/* Pinned Compact Header */}
      <div className="shrink-0 p-4 sm:p-5 pb-3 border-b border-slate-100 bg-white">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar name={user.name} avatarUrl={user.avatarUrl} size="md" className="sm:w-12 sm:h-12" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-base sm:text-xl font-extrabold text-slate-900 truncate">
                  {user.name}
                </h2>
                <Link
                  to={`/users/${user._id}`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  className="text-slate-400 hover:text-indigoBrand shrink-0 p-0.5"
                  title="View public profile"
                  aria-label={`View ${user.name}'s profile`}
                >
                  <ExternalLink className="w-4 h-4" />
                </Link>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 line-clamp-1 sm:line-clamp-2">
                {user.headline || 'Ready to ship something awesome'}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-bold border shrink-0 ${scoreBadgeClass}`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{score}%</span>
            <span className="hidden sm:inline">Match</span>
          </span>
        </div>

        {/* Location & Experience */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2.5 text-[11px] sm:text-xs text-slate-500">
          {user.college && (
            <span className="inline-flex items-center gap-1 truncate max-w-full">
              <GraduationCap className="w-3.5 h-3.5 text-indigoBrand shrink-0" />
              <span className="truncate">{user.college}</span>
            </span>
          )}
          {user.city && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-coral shrink-0" />
              <span>{user.city}</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
            Exp {user.experienceLevel || 2}/4
          </span>
        </div>
      </div>

      {/* Internally Scrollable Card Body (prevents overflow over PASS/LIKE buttons) */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y no-scrollbar p-4 sm:p-5 space-y-3.5">
        {/* Roles & Needed Roles */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-slate-50 rounded-2xl p-2.5 sm:p-3">
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Can Perform
            </p>
            <div className="flex flex-wrap gap-1">
              {(user.roles || []).map((r) => (
                <RoleBadge key={r} role={r} size="xs" />
              ))}
            </div>
          </div>
          <div className="bg-slate-50 rounded-2xl p-2.5 sm:p-3">
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Looking For
            </p>
            <div className="flex flex-wrap gap-1">
              {(user.requiredRoles || []).length > 0 ? (
                user.requiredRoles.map((r) => <RoleBadge key={r} role={r} size="xs" />)
              ) : (
                <span className="text-xs text-slate-500">Open to any</span>
              )}
            </div>
          </div>
        </div>

        {/* Top Skills with Proficiency */}
        {(user.skills || []).length > 0 && (
          <div>
            <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Top Skills
            </p>
            <div className="flex flex-wrap gap-1.5">
              {user.skills.slice(0, 6).map((sk, idx) => (
                <div
                  key={`${sk.name}-${idx}`}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-[11px] sm:text-xs font-medium text-slate-700"
                >
                  <span>{sk.name}</span>
                  <span className="flex gap-0.5" aria-label={`Level ${sk.level} of 5`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <span
                        key={n}
                        className={`w-1.5 h-1.5 rounded-full ${
                          n <= sk.level ? 'bg-indigoBrand' : 'bg-slate-200'
                        }`}
                      />
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Interests & Availability */}
        {((user.interests || []).length > 0 || (user.availability || []).length > 0) && (
          <div className="flex flex-wrap gap-1.5">
            {(user.interests || []).slice(0, 4).map((interest) => (
              <span
                key={interest}
                className="px-2.5 py-0.5 rounded-full bg-coral-light text-coral text-[11px] sm:text-xs font-medium"
              >
                {interest}
              </span>
            ))}
            {(user.availability || []).slice(0, 3).map((slot) => (
              <span
                key={slot}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] sm:text-xs"
              >
                <Clock className="w-3 h-3" />
                {formatSlotLabel(slot)}
              </span>
            ))}
          </div>
        )}

        {/* Why This Person Panel */}
        <div className="rounded-2xl bg-indigoBrand-light/70 border border-indigo-100 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigoBrand uppercase tracking-wide mb-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Why This Person
          </div>
          <ul className="space-y-1">
            {(compatibility.reasons || []).slice(0, 4).map((reason, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                <CheckCircle2 className="w-3.5 h-3.5 text-match shrink-0 mt-0.5" />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </div>

        {(user.buildingGoal || user.eventPitch) && (
          <p className="text-xs text-slate-600 italic bg-slate-50 rounded-xl p-2.5">
            &ldquo;{user.eventPitch || user.buildingGoal}&rdquo;
          </p>
        )}
      </div>

      {/* Pinned Compact Footer */}
      <div className="shrink-0 px-4 sm:px-5 py-2.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400 truncate">
          Links unlock on mutual match
        </span>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onReportClick?.(user);
          }}
          className="inline-flex items-center gap-1 text-[11px] sm:text-xs text-slate-500 hover:text-rose-600 font-semibold shrink-0"
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          Report / Block
        </button>
      </div>
    </motion.div>
  );
}
