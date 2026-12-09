import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, MessageSquare, X } from 'lucide-react';
import { Avatar } from './Avatar.jsx';
import { RoleBadge } from './RoleBadge.jsx';

export function MatchCelebrationModal({ match, onClose }) {
  const dialogRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (match && !dialog.open) {
      dialog.showModal();
    } else if (!match && dialog.open) {
      dialog.close();
    }
  }, [match]);

  if (!match) return null;

  const other = match.otherUser || {};

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="match-modal-title"
      className="w-full max-w-md rounded-3xl bg-white p-0 shadow-2xl border border-emerald-200 overflow-hidden"
    >
      <div className="bg-gradient-to-br from-emerald-500 via-teal-500 to-indigoBrand p-6 text-white text-center relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full bg-white/15 hover:bg-white/25"
          aria-label="Close match celebration"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center mx-auto mb-3">
          <Sparkles className="w-6 h-6" />
        </div>
        <h1 id="match-modal-title" className="text-2xl font-extrabold">
          It&apos;s a Mutual Match!
        </h1>
        <p className="text-sm text-white/90 mt-1">
          You and {other.name} both liked each other ({match.compatibilityScore}% compatibility)
        </p>
      </div>

      <div className="p-6 text-center space-y-4">
        <div className="flex flex-col items-center">
          <Avatar name={other.name} avatarUrl={other.avatarUrl} size="xl" />
          <h2 className="text-lg font-bold text-slate-900 mt-3">{other.name}</h2>
          <p className="text-sm text-slate-600">{other.headline || 'Hackathon Builder'}</p>
          <div className="flex flex-wrap justify-center gap-1.5 mt-2">
            {(other.roles || []).map((r) => (
              <RoleBadge key={r} role={r} size="xs" />
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Keep Swiping
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate(`/chat/${match._id}`);
            }}
            className="flex-1 py-2.5 px-4 rounded-xl bg-match hover:bg-emerald-600 text-white text-sm font-semibold flex items-center justify-center gap-2 transition"
          >
            <MessageSquare className="w-4 h-4" />
            Start Chatting
          </button>
        </div>
      </div>
    </dialog>
  );
}
