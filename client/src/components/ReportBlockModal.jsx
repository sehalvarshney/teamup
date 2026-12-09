import { useEffect, useRef, useState } from 'react';
import { ShieldAlert, Ban, X } from 'lucide-react';
import { api } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { REPORT_REASONS } from '../utils/constants.js';
import { getErrorMessage } from '../utils/formatters.js';

export function ReportBlockModal({ isOpen, onClose, targetUser, onBlocked }) {
  const dialogRef = useRef(null);
  const toast = useToast();
  const [mode, setMode] = useState('REPORT');
  const [reason, setReason] = useState('SPAM');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      setMode('REPORT');
      setReason('SPAM');
      setDetails('');
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const handleClose = () => {
    onClose?.();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!targetUser?._id) return;
    setSubmitting(true);
    try {
      if (mode === 'REPORT') {
        await api.post('/reports', {
          reportedUserId: targetUser._id,
          reason,
          details
        });
        toast.success(`Report submitted for ${targetUser.name}`);
        onClose?.();
      } else {
        await api.post('/blocks', {
          blockedId: targetUser._id,
          reason: details || 'Blocked by user'
        });
        toast.success(`${targetUser.name} has been blocked`);
        onBlocked?.(targetUser._id);
        onClose?.();
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={handleClose}
      aria-labelledby="safety-modal-title"
      className="w-full max-w-md rounded-2xl bg-white p-0 shadow-2xl border border-slate-200 backdrop:bg-slate-900/50"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 id="safety-modal-title" className="text-lg font-bold text-slate-900">
              Safety Actions for {targetUser?.name || 'User'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Reports are reviewed by admins. Blocking hides matches and closes chat immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close safety dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 mt-4 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setMode('REPORT')}
            className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition ${
              mode === 'REPORT' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <ShieldAlert className="w-4 h-4 text-amber-500" />
            Report User
          </button>
          <button
            type="button"
            onClick={() => setMode('BLOCK')}
            className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition ${
              mode === 'BLOCK' ? 'bg-white text-rose-600 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Ban className="w-4 h-4 text-rose-500" />
            Block User
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {mode === 'REPORT' ? (
            <div>
              <label htmlFor="report-reason" className="block text-sm font-semibold text-slate-700 mb-1">
                Reason
              </label>
              <select
                id="report-reason"
                name="reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigoBrand focus:ring-2 focus:ring-indigoBrand/20 outline-none"
              >
                {REPORT_REASONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
              Blocking <strong>{targetUser?.name}</strong> will immediately hide any match, close chat access, and remove them from your discovery deck.
            </div>
          )}

          <div>
            <label htmlFor="safety-details" className="block text-sm font-semibold text-slate-700 mb-1">
              {mode === 'REPORT' ? 'Additional details' : 'Note (optional)'}
            </label>
            <textarea
              id="safety-details"
              name="details"
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder={
                mode === 'REPORT'
                  ? 'Describe what happened so moderators can investigate...'
                  : 'Optional note...'
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigoBrand focus:ring-2 focus:ring-indigoBrand/20 outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-4 py-2 rounded-xl text-sm font-semibold text-white transition disabled:opacity-60 ${
                mode === 'BLOCK' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-indigoBrand hover:bg-indigoBrand-hover'
              }`}
            >
              {submitting
                ? 'Submitting...'
                : mode === 'BLOCK'
                ? 'Confirm Block'
                : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
