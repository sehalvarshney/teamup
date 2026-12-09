import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarPlus, AlertTriangle } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../utils/formatters.js';

export function OrganiserCreateEventPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const todayStr = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const endStr = new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 10);

  const [form, setForm] = useState({
    name: '',
    description: '',
    startDate: todayStr,
    endDate: endStr,
    teamFormationDeadline: todayStr,
    themesInput: 'AI, FinTech, Open Source',
    minTeamSize: 2,
    maxTeamSize: 4,
    location: 'Hybrid / Online',
    status: 'UPCOMING'
  });
  const [submitting, setSubmitting] = useState(false);

  const isApproved = user?.role === 'ADMIN' || user?.organiserStatus === 'APPROVED';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const themes = form.themesInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const { data } = await api.post('/events', {
        name: form.name,
        description: form.description,
        startDate: form.startDate,
        endDate: form.endDate,
        teamFormationDeadline: form.teamFormationDeadline,
        themes,
        minTeamSize: Number(form.minTeamSize),
        maxTeamSize: Number(form.maxTeamSize),
        location: form.location,
        status: form.status
      });
      toast.success('Hackathon event created!');
      navigate(`/events/${data.data.event._id}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Create Hackathon Event</h1>
          <p className="text-sm text-slate-600 mt-1">
            Publish a hackathon space with themes, deadlines, and team-size rules.
          </p>
        </div>

        {!isApproved ? (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-start gap-3 text-amber-900">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
            <div>
              <h2 className="font-bold text-sm">Organiser Account Pending Admin Approval</h2>
              <p className="text-xs mt-1">
                Your current status is <strong>{user?.organiserStatus}</strong>. An administrator must approve your organiser account before you can create or edit hackathon events.
              </p>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-3xl border border-slate-200 shadow-card p-6 sm:p-8 space-y-4"
          >
            <div>
              <label htmlFor="ev-name" className="block text-sm font-semibold text-slate-700 mb-1">
                Hackathon Name
              </label>
              <input
                id="ev-name"
                required
                minLength={3}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="AI Builders Weekend 2026"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="ev-desc" className="block text-sm font-semibold text-slate-700 mb-1">
                Description
              </label>
              <textarea
                id="ev-desc"
                required
                minLength={10}
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe tracks, prizes, judging criteria, and schedule..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="ev-start" className="block text-sm font-semibold text-slate-700 mb-1">
                  Start Date
                </label>
                <input
                  id="ev-start"
                  type="date"
                  required
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ev-end" className="block text-sm font-semibold text-slate-700 mb-1">
                  End Date
                </label>
                <input
                  id="ev-end"
                  type="date"
                  required
                  value={form.endDate}
                  onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ev-deadline" className="block text-sm font-semibold text-slate-700 mb-1">
                  Team Deadline
                </label>
                <input
                  id="ev-deadline"
                  type="date"
                  required
                  value={form.teamFormationDeadline}
                  onChange={(e) => setForm({ ...form, teamFormationDeadline: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="ev-min" className="block text-sm font-semibold text-slate-700 mb-1">
                  Min Team Size
                </label>
                <input
                  id="ev-min"
                  type="number"
                  min={1}
                  max={10}
                  value={form.minTeamSize}
                  onChange={(e) => setForm({ ...form, minTeamSize: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ev-max" className="block text-sm font-semibold text-slate-700 mb-1">
                  Max Team Size
                </label>
                <input
                  id="ev-max"
                  type="number"
                  min={1}
                  max={10}
                  value={form.maxTeamSize}
                  onChange={(e) => setForm({ ...form, maxTeamSize: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ev-status" className="block text-sm font-semibold text-slate-700 mb-1">
                  Status
                </label>
                <select
                  id="ev-status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                >
                  <option value="UPCOMING">UPCOMING</option>
                  <option value="ACTIVE">ACTIVE</option>
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ev-themes" className="block text-sm font-semibold text-slate-700 mb-1">
                  Themes (comma-separated)
                </label>
                <input
                  id="ev-themes"
                  required
                  value={form.themesInput}
                  onChange={(e) => setForm({ ...form, themesInput: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ev-loc" className="block text-sm font-semibold text-slate-700 mb-1">
                  Location
                </label>
                <input
                  id="ev-loc"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-coral hover:bg-coral-hover text-white font-bold text-sm"
            >
              <CalendarPlus className="w-4 h-4" />
              {submitting ? 'Publishing...' : 'Publish Hackathon'}
            </button>
          </form>
        )}
      </div>
    </AppLayout>
  );
}
