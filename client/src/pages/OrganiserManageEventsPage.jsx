import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, PlusCircle, Edit3, Save, AlertTriangle } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { CardSkeleton } from '../components/Skeleton.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatDate, getErrorMessage } from '../utils/formatters.js';

export function OrganiserManageEventsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const isApproved = user?.role === 'ADMIN' || user?.organiserStatus === 'APPROVED';

  const loadEvents = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/events', { params: { organiser: 'me' } });
      setEvents(data.data.events || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await api.put(`/events/${editing._id}`, {
        name: editing.name,
        description: editing.description,
        minTeamSize: Number(editing.minTeamSize),
        maxTeamSize: Number(editing.maxTeamSize),
        location: editing.location,
        status: editing.status
      });
      toast.success('Event updated');
      setEditing(null);
      await loadEvents();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Manage Hackathons</h1>
            <p className="text-sm text-slate-600 mt-1">
              Update event information, team size rules, and monitor participant sign-ups.
            </p>
          </div>
          {isApproved && (
            <Link
              to="/organiser/events/new"
              className="self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-coral text-white text-xs font-bold hover:bg-coral-hover"
            >
              <PlusCircle className="w-4 h-4" />
              New Event
            </Link>
          )}
        </div>

        {!isApproved && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-amber-900 text-xs">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <strong>Approval Required:</strong> Your organiser status is{' '}
              <strong>{user?.organiserStatus}</strong>. An admin must approve your account before you can create or modify events.
            </div>
          </div>
        )}

        {editing && (
          <form
            onSubmit={handleSaveEdit}
            className="bg-white rounded-2xl border border-indigo-200 shadow-card p-5 space-y-4"
          >
            <h2 className="text-lg font-bold text-slate-900">Editing: {editing.name}</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Name</label>
                <input
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Location</label>
                <input
                  value={editing.location}
                  onChange={(e) => setEditing({ ...editing, location: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
              <textarea
                rows={3}
                required
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Min Team Size</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={editing.minTeamSize}
                  onChange={(e) => setEditing({ ...editing, minTeamSize: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Max Team Size</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={editing.maxTeamSize}
                  onChange={(e) => setEditing({ ...editing, maxTeamSize: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                <select
                  value={editing.status}
                  onChange={(e) => setEditing({ ...editing, status: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="UPCOMING">UPCOMING</option>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigoBrand text-white text-xs font-bold"
              >
                <Save className="w-4 h-4" />
                Save Changes
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <CardSkeleton count={2} />
        ) : events.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No events created yet"
            description="Once approved, create your first hackathon to start onboarding builders."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {events.map((ev) => (
              <div
                key={ev._id}
                className="bg-white rounded-2xl border border-slate-200 shadow-card p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-indigoBrand">
                      {ev.status}
                    </span>
                    <h2 className="text-lg font-extrabold text-slate-900">{ev.name}</h2>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                    {ev.participantCount} builders
                  </span>
                </div>
                <p className="text-xs text-slate-600 line-clamp-2">{ev.description}</p>
                <p className="text-xs text-slate-500">
                  {formatDate(ev.startDate)} – {formatDate(ev.endDate)} · Team size{' '}
                  {ev.minTeamSize}–{ev.maxTeamSize}
                </p>
                <div className="flex gap-2 pt-2">
                  <Link
                    to={`/events/${ev._id}`}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
                  >
                    View
                  </Link>
                  {isApproved && (
                    <button
                      type="button"
                      onClick={() => setEditing({ ...ev })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit Event
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
