import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Users, PlusCircle, Check, X, Crown, ArrowRight } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { RoleBadge } from '../components/RoleBadge.jsx';
import { CardSkeleton } from '../components/Skeleton.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { BUILDER_ROLES, ROLE_META } from '../utils/constants.js';
import { getErrorMessage } from '../utils/formatters.js';

export function TeamsPage() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();
  const navigate = useNavigate();

  const [myTeams, setMyTeams] = useState([]);
  const [invites, setInvites] = useState([]);
  const [joinedEvents, setJoinedEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  const [form, setForm] = useState({
    eventId: '',
    name: '',
    description: '',
    maxSize: 4,
    captainRole: user?.roles?.[0] || 'FRONTEND',
    openRoles: ['BACKEND', 'DESIGN']
  });
  const [creating, setCreating] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [teamsRes, eventsRes] = await Promise.all([
        api.get('/teams'),
        api.get('/events', { params: { joined: 'true' } })
      ]);
      setMyTeams(teamsRes.data.data.myTeams || []);
      setInvites(teamsRes.data.data.incomingInvites || []);
      const evs = eventsRes.data.data.events || [];
      setJoinedEvents(evs);
      if (evs.length > 0 && !form.eventId) {
        setForm((prev) => ({
          ...prev,
          eventId: evs[0]._id,
          maxSize: evs[0].maxTeamSize || 4
        }));
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const refresh = () => loadAll();
    socket.on('team:invite', refresh);
    socket.on('team:updated', refresh);
    return () => {
      socket.off('team:invite', refresh);
      socket.off('team:updated', refresh);
    };
  }, [socket]);

  const toggleOpenRole = (role) => {
    setForm((prev) => ({
      ...prev,
      openRoles: prev.openRoles.includes(role)
        ? prev.openRoles.filter((r) => r !== role)
        : [...prev.openRoles, role]
    }));
  };

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const { data } = await api.post('/teams', form);
      toast.success('Team created!');
      setShowCreate(false);
      navigate(`/teams/${data.data.team._id}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const handleInviteResponse = async (inviteId, action) => {
    try {
      const { data } = await api.post(`/invites/${inviteId}/respond`, { action });
      toast.success(action === 'ACCEPT' ? 'Joined team!' : 'Invitation declined');
      await loadAll();
      if (action === 'ACCEPT' && data.data.team?._id) {
        navigate(`/teams/${data.data.team._id}`);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
      await loadAll();
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Teams &amp; Invites</h1>
            <p className="text-sm text-slate-600 mt-1">
              Form your hackathon squad, invite matched builders, and manage open roles.
            </p>
          </div>
          {joinedEvents.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-coral hover:bg-coral-hover text-white text-xs font-bold shadow-sm"
            >
              <PlusCircle className="w-4 h-4" />
              {showCreate ? 'Close Form' : 'Create Team'}
            </button>
          )}
        </div>

        {/* Create Team Drawer */}
        {showCreate && (
          <form
            onSubmit={handleCreateTeam}
            className="bg-white rounded-2xl border border-slate-200 shadow-card p-5 sm:p-6 space-y-4"
          >
            <h2 className="text-lg font-bold text-slate-900">Create a Hackathon Team</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="tm-event" className="block text-xs font-bold text-slate-700 mb-1">
                  Hackathon Event
                </label>
                <select
                  id="tm-event"
                  value={form.eventId}
                  onChange={(e) => {
                    const ev = joinedEvents.find((x) => x._id === e.target.value);
                    setForm({
                      ...form,
                      eventId: e.target.value,
                      maxSize: ev?.maxTeamSize || 4
                    });
                  }}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {joinedEvents.map((ev) => (
                    <option key={ev._id} value={ev._id}>
                      {ev.name} (Size {ev.minTeamSize}–{ev.maxTeamSize})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tm-name" className="block text-xs font-bold text-slate-700 mb-1">
                  Team Name
                </label>
                <input
                  id="tm-name"
                  required
                  minLength={2}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Neural Ninjas"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="tm-role" className="block text-xs font-bold text-slate-700 mb-1">
                  Your Role in Team
                </label>
                <select
                  id="tm-role"
                  value={form.captainRole}
                  onChange={(e) => setForm({ ...form, captainRole: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {BUILDER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_META[r]?.label || r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tm-max" className="block text-xs font-bold text-slate-700 mb-1">
                  Max Team Size
                </label>
                <input
                  id="tm-max"
                  type="number"
                  min={2}
                  max={10}
                  value={form.maxSize}
                  onChange={(e) => setForm({ ...form, maxSize: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-slate-700 mb-1.5">Open Roles Needed</p>
              <div className="flex flex-wrap gap-1.5">
                {BUILDER_ROLES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => toggleOpenRole(r)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                      form.openRoles.includes(r)
                        ? 'bg-indigoBrand text-white border-indigoBrand'
                        : 'bg-white text-slate-600 border-slate-300'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="tm-desc" className="block text-xs font-bold text-slate-700 mb-1">
                Project Vision (optional)
              </label>
              <textarea
                id="tm-desc"
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="What your team plans to build..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2.5 rounded-xl bg-indigoBrand text-white text-sm font-bold hover:bg-indigoBrand-hover disabled:opacity-60"
            >
              {creating ? 'Creating...' : 'Create Team'}
            </button>
          </form>
        )}

        {/* Incoming Invites */}
        {invites.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900">
              Pending Team Invitations ({invites.length})
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {invites.map((inv) => (
                <div
                  key={inv._id}
                  className="bg-white rounded-2xl border border-indigo-200 bg-indigoBrand-light/30 p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-slate-900">{inv.teamId?.name}</h3>
                      <RoleBadge role={inv.role} size="xs" />
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      Invited by <strong>{inv.inviterId?.name}</strong> for{' '}
                      <strong>{inv.eventId?.name}</strong>
                    </p>
                    {inv.message && (
                      <p className="text-xs text-slate-500 mt-1.5 italic">&ldquo;{inv.message}&rdquo;</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleInviteResponse(inv._id, 'ACCEPT')}
                      className="flex-1 inline-flex items-center justify-center gap-1 py-2 rounded-xl bg-match hover:bg-emerald-600 text-white text-xs font-bold"
                    >
                      <Check className="w-4 h-4" />
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => handleInviteResponse(inv._id, 'DECLINE')}
                      className="flex-1 inline-flex items-center justify-center gap-1 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-bold"
                    >
                      <X className="w-4 h-4" />
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* My Teams */}
        {loading ? (
          <CardSkeleton count={2} />
        ) : myTeams.length === 0 ? (
          <EmptyState
            icon={Users}
            title="You are not in a team yet"
            description="Create a team for one of your joined hackathons or accept an invitation from a matched builder."
            action={
              joinedEvents.length === 0 ? (
                <Link
                  to="/events"
                  className="inline-block px-5 py-2.5 rounded-xl bg-coral text-white text-sm font-bold"
                >
                  Join a Hackathon
                </Link>
              ) : null
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {myTeams.map((team) => {
              const isCaptain = String(team.captainId?._id || team.captainId) === String(user?._id);
              return (
                <div
                  key={team._id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-card p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-indigoBrand">
                          {team.eventId?.name}
                        </p>
                        <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-1.5">
                          {team.name}
                          {isCaptain && <Crown className="w-4 h-4 text-amber-500" title="Captain" />}
                        </h3>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          team.status === 'FULL'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-indigoBrand-light text-indigoBrand'
                        }`}
                      >
                        {team.members.length}/{team.maxSize} · {team.status}
                      </span>
                    </div>

                    {team.description && (
                      <p className="text-xs text-slate-600 line-clamp-2">{team.description}</p>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {(team.members || []).map((m) => (
                        <span
                          key={m.userId?._id || m.userId}
                          className="px-2.5 py-1 rounded-xl bg-slate-100 text-xs font-medium text-slate-700"
                        >
                          {m.userId?.name || 'Member'} ({m.role})
                        </span>
                      ))}
                    </div>
                  </div>

                  <Link
                    to={`/teams/${team._id}`}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                  >
                    <span>Manage Team</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
