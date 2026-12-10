import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag, ArrowLeft, ShieldAlert } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { api } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatDate, getErrorMessage } from '../utils/formatters.js';

export function AdminReportsPage() {
  const toast = useToast();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notesByReport, setNotesByReport] = useState({});

  const loadReports = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/reports');
      setReports(data.data.reports || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleAction = async (reportId, status, actionTaken) => {
    try {
      const customNote = notesByReport[reportId]?.trim();
      const { data } = await api.patch(`/admin/reports/${reportId}`, {
        status,
        actionTaken,
        resolutionNotes: customNote || `Handled by admin (${actionTaken})`
      });
      if (data?.data?.autoBanned) {
        toast.success('3rd warning reached — user automatically banned');
      } else if (actionTaken === 'WARNING') {
        toast.success('Warning sent to user');
      } else {
        toast.success(`Report marked ${status}${actionTaken === 'BANNED' ? ' and user banned' : ''}`);
      }
      loadReports();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <Link
              to="/admin"
              className="inline-flex items-center gap-1 text-xs font-bold text-indigoBrand hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Admin Console
            </Link>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              Report Moderation Queue
            </h1>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-slate-500">Loading reports...</p>
        ) : reports.length === 0 ? (
          <EmptyState
            icon={Flag}
            title="No reports to review"
            description="Community reports submitted by users will appear here."
          />
        ) : (
          <div className="space-y-4">
            {reports.map((rep) => (
              <div
                key={rep._id}
                className="bg-white rounded-2xl border border-slate-200 shadow-card p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-rose-500" />
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 text-xs font-bold">
                      {rep.reason}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        rep.status === 'OPEN'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {rep.status}
                    </span>
                  </div>
                  <span className="text-xs text-slate-400">{formatDate(rep.createdAt)}</span>
                </div>

                <div className="text-sm text-slate-700 space-y-1">
                  <p>
                    <strong>Reported User:</strong> {rep.reportedUserId?.name} (
                    {rep.reportedUserId?.email}){' '}
                    {rep.reportedUserId?.warningCount > 0 && !rep.reportedUserId?.isBanned && (
                      <span className="inline-block ml-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                        {rep.reportedUserId.warningCount}/3 warnings
                        {rep.reportedUserId.warningCount === 2 ? ' · next auto-bans' : ''}
                      </span>
                    )}{' '}
                    {rep.reportedUserId?.isBanned && (
                      <span className="text-xs font-bold text-rose-600">[BANNED]</span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500">
                    <strong>Reporter:</strong> {rep.reporterId?.name} ({rep.reporterId?.email})
                  </p>
                  {rep.details && (
                    <p className="text-xs bg-slate-50 rounded-xl p-3 mt-2 text-slate-700">
                      {rep.details}
                    </p>
                  )}
                </div>

                {rep.status === 'OPEN' ? (
                  <div className="space-y-2.5 pt-2">
                    <input
                      type="text"
                      value={notesByReport[rep._id] || ''}
                      onChange={(e) =>
                        setNotesByReport((prev) => ({ ...prev, [rep._id]: e.target.value }))
                      }
                      placeholder="Optional note / warning message for the reported user..."
                      maxLength={300}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigoBrand"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleAction(rep._id, 'RESOLVED', 'WARNING')}
                        className="px-3.5 py-2 rounded-xl bg-indigoBrand text-white text-xs font-bold"
                      >
                        Resolve (Warning)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAction(rep._id, 'RESOLVED', 'BANNED')}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold"
                      >
                        Ban Reported User
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAction(rep._id, 'DISMISSED', 'NONE')}
                        className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 pt-1">
                    Action taken: <strong>{rep.actionTaken}</strong>
                    {rep.resolutionNotes ? ` · ${rep.resolutionNotes}` : ''}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
