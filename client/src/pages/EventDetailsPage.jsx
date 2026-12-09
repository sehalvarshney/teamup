import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Calendar, MapPin, Users, Flame, LogOut, Save, ShieldCheck } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { CardSkeleton } from '../components/Skeleton.jsx';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { BUILDER_ROLES, ROLE_META } from '../utils/constants.js';
import { formatDate, getErrorMessage } from '../utils/formatters.js';

export function EventDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [event, setEvent] = useState(null);
  const [myTeam, setMyTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [requiredRoles, setRequiredRoles] = useState([]);
  const [pitch, setPitch] = useState('');
  const [busy, setBusy] = useState(false);

  const loadDetails = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/events/${id}`);
      const ev = data.data.event;
      setEvent(ev);
      setMyTeam(data.data.myTeam);
      if (ev.myRequirements) {
        setRequiredRoles(ev.myRequirements.requiredRoles || []);
        setPitch(ev.myRequirements.pitch || '');
      } else if (user?.requiredRoles) {
        setRequiredRoles(user.requiredRoles);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetails();
  }, [id]);

  const toggleRole = (role) => {
    setRequiredRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const handleJoin = async () => {
    setBusy(true);
    try {
      await api.post(`/events/${id}/join`, { requiredRoles, pitch });
      toast.success('Joined hackathon! Your discovery deck is ready.');
      await loadDetails();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    setBusy(true);
    try {
      await api.post(`/events/${id}/leave`);
      toast.info('You left this hackathon.');
      await loadDetails();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateReq = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.put(`/events/${id}/requirements`, { requiredRoles, pitch });
      toast.success('Event teammate requirements updated');
      await loadDetails();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppLayout>
      {loading ? (
        <CardSkeleton count={1} />
      ) : !event ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
          <p className="font-bold text-slate-800">Event not found.</p>
          <Link to="/events" className="text-sm font-semibold text-indigoBrand mt-2 inline-block">
            Back to Events
          </Link>
        </div>
      ) : (
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-card p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="px-3 py-1 rounded-full bg-indigoBrand-light text-indigoBrand text-xs font-bold uppercase">
                {event.status}
              </span>
              {event.organiser && (
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Organised by <strong className="text-slate-700">{event.organiser.name}</strong>
                </span>
              )}
            </div>

            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{event.name}</h1>
              <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
                {event.description}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {(event.themes || []).map((t) => (
                <span
                  key={t}
                  className="px-3 py-1 rounded-full bg-coral-light text-coral text-xs font-semibold"
                >
                  {t}
                </span>
              ))}
            </div>

            <div className="grid sm:grid-cols-3 gap-3 pt-2">
              <div className="rounded-2xl bg-slate-50 p-3.5 text-xs">
                <p className="text-slate-500 font-semibold flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-indigoBrand" />
                  Event Dates
                </p>
                <p className="font-bold text-slate-900 mt-1">
                  {formatDate(event.startDate)} – {formatDate(event.endDate)}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5 text-xs">
                <p className="text-slate-500 font-semibold flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-coral" />
                  Location &amp; Deadline
                </p>
                <p className="font-bold text-slate-900 mt-1">
                  {event.location} · Form teams by {formatDate(event.teamFormationDeadline)}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5 text-xs">
                <p className="text-slate-500 font-semibold flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-emerald-600" />
                  Rules &amp; Builders
                </p>
                <p className="font-bold text-slate-900 mt-1">
                  {event.participantCount} joined · Team {event.minTeamSize}–{event.maxTeamSize} members
                </p>
              </div>
            </div>

            {myTeam && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase text-emerald-700">Your Team in this Event</p>
                  <p className="text-base font-bold text-slate-900">
                    {myTeam.name} ({myTeam.members?.length}/{myTeam.maxSize})
                  </p>
                </div>
                <Link
                  to={`/teams/${myTeam._id}`}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 text-center"
                >
                  Open Team
                </Link>
              </div>
            )}
          </div>

          {/* Participation & Teammate Requirements */}
          {user?.role === 'BUILDER' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-card p-6 sm:p-8 space-y-5">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {event.isJoined
                    ? 'Your Teammate Requirements for This Event'
                    : 'Join Hackathon & Set Teammate Needs'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Select the roles you want in your squad so the discovery deck ranks complementary builders first.
                </p>
              </div>

              <form onSubmit={handleUpdateReq} className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {BUILDER_ROLES.map((role) => {
                    const active = requiredRoles.includes(role);
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => toggleRole(role)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                          active
                            ? 'bg-coral text-white border-coral'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {ROLE_META[role]?.label || role}
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label htmlFor="ev-pitch" className="block text-sm font-semibold text-slate-700 mb-1">
                    Project Idea / Pitch for this Event (optional)
                  </label>
                  <textarea
                    id="ev-pitch"
                    rows={2}
                    value={pitch}
                    onChange={(e) => setPitch(e.target.value)}
                    placeholder="Building an AI accessibility tool for live lectures..."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigoBrand"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {!event.isJoined ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleJoin}
                      className="px-6 py-3 rounded-xl bg-coral hover:bg-coral-hover text-white font-bold text-sm transition disabled:opacity-60"
                    >
                      {busy ? 'Joining...' : 'Join Hackathon'}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => navigate(`/events/${id}/discover`)}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-coral hover:bg-coral-hover text-white font-bold text-sm"
                      >
                        <Flame className="w-4 h-4" />
                        Open Swipe Deck
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-indigoBrand hover:bg-indigoBrand-hover text-white font-bold text-sm"
                      >
                        <Save className="w-4 h-4" />
                        Save Requirements
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleLeave}
                        className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-slate-300 text-slate-700 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 font-semibold text-sm ml-auto"
                      >
                        <LogOut className="w-4 h-4" />
                        Leave Event
                      </button>
                    </>
                  )}
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </AppLayout>
  );
}
