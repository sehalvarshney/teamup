import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Crown, UserPlus, LogOut, ArrowRightLeft } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { RoleBadge } from '../components/RoleBadge.jsx';
import { CardSkeleton } from '../components/Skeleton.jsx';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { BUILDER_ROLES } from '../utils/constants.js';
import { getErrorMessage } from '../utils/formatters.js';

export function TeamDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [team, setTeam] = useState(null);
  const [pendingInvites, setPendingInvites] = useState([]);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);

  const [inviteeId, setInviteeId] = useState('');
  const [inviteRole, setInviteRole] = useState('BACKEND');
  const [inviteMsg, setInviteMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const loadTeam = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/teams/${id}`);
      const loadedTeam = data.data.team;
      setTeam(loadedTeam);
      setPendingInvites(data.data.pendingInvites || []);

      if (loadedTeam?.eventId?._id) {
        const mRes = await api.get('/matches', { params: { eventId: loadedTeam.eventId._id } });
        const list = mRes.data.data.matches || [];
        setMatches(list);
        if (list.length > 0 && !inviteeId) {
          setInviteeId(list[0].otherUser._id);
        }
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTeam();
  }, [id]);

  const isCaptain = team && String(team.captainId?._id || team.captainId) === String(user?._id);
  const isMember =
    team && (team.members || []).some((m) => String(m.userId?._id || m.userId) === String(user?._id));

  const memberIds = new Set((team?.members || []).map((m) => String(m.userId?._id || m.userId)));
  const invitableMatches = matches.filter((m) => !memberIds.has(String(m.otherUser?._id)));

  const handleSendInvite = async (e) => {
    e.preventDefault();
    if (!inviteeId) return;
    setBusy(true);
    try {
      await api.post(`/teams/${id}/invites`, {
        inviteeId,
        role: inviteRole,
        message: inviteMsg
      });
      toast.success('Invitation sent!');
      setInviteMsg('');
      await loadTeam();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    setBusy(true);
    try {
      await api.post(`/teams/${id}/leave`);
      toast.info('You left the team.');
      navigate('/teams');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleTransferCaptain = async (newCaptainId) => {
    setBusy(true);
    try {
      await api.post(`/teams/${id}/transfer-captain`, { newCaptainId });
      toast.success('Captaincy transferred!');
      await loadTeam();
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
      ) : !team ? (
        <div className="bg-white rounded-2xl p-8 text-center">
          <p className="font-bold text-slate-800">Team not found.</p>
          <Link to="/teams" className="text-sm font-semibold text-indigoBrand mt-2 inline-block">
            Back to Teams
          </Link>
        </div>
      ) : (
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Team Summary */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-card p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <Link
                  to={`/events/${team.eventId?._id}`}
                  className="text-xs font-bold text-indigoBrand hover:underline"
                >
                  {team.eventId?.name}
                </Link>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
                  {team.name}
                </h1>
                {team.description && <p className="text-sm text-slate-600 mt-1.5">{team.description}</p>}
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold ${
                  team.status === 'FULL'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-indigoBrand-light text-indigoBrand'
                }`}
              >
                {team.members.length} / {team.maxSize} Members · {team.status}
              </span>
            </div>

            {/* Open Roles */}
            {team.openRoles?.length > 0 && (
              <div>
                <p className="text-xs font-bold uppercase text-slate-500 mb-2">Open Roles</p>
                <div className="flex flex-wrap gap-1.5">
                  {team.openRoles.map((r, i) => (
                    <RoleBadge key={`${r}-${i}`} role={r} />
                  ))}
                </div>
              </div>
            )}

            {/* Members */}
            <div>
              <h2 className="text-sm font-bold uppercase text-slate-500 mb-3">Team Roster</h2>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                {team.members.map((m) => {
                  const memberUser = m.userId || {};
                  const memberIsCaptain =
                    String(memberUser._id) === String(team.captainId?._id || team.captainId);
                  return (
                    <div
                      key={memberUser._id}
                      className="p-4 flex flex-wrap items-center justify-between gap-3 bg-white"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar name={memberUser.name} avatarUrl={memberUser.avatarUrl} size="md" />
                        <div>
                          <Link
                            to={`/users/${memberUser._id}`}
                            className="font-bold text-slate-900 hover:text-indigoBrand flex items-center gap-1.5"
                          >
                            <span>{memberUser.name}</span>
                            {memberIsCaptain && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">
                                <Crown className="w-3 h-3" />
                                Captain
                              </span>
                            )}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {memberUser.headline || memberUser.college || 'Builder'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <RoleBadge role={m.role} size="xs" />
                        {isCaptain && !memberIsCaptain && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleTransferCaptain(memberUser._id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                            Make Captain
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {isMember && (
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleLeave}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold"
                >
                  <LogOut className="w-4 h-4" />
                  Leave Team
                </button>
              </div>
            )}
          </div>

          {/* Captain Invite Panel */}
          {isCaptain && team.status === 'FORMING' && team.members.length < team.maxSize && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-card p-6 sm:p-8 space-y-4">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-indigoBrand" />
                  Invite a Matched Teammate
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Only builders you have mutually matched with in this hackathon can be invited.
                </p>
              </div>

              {invitableMatches.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-4">
                  No uninvited mutual matches available in this event yet.{' '}
                  <Link to={`/events/${team.eventId?._id}/discover`} className="text-indigoBrand font-bold">
                    Discover more builders
                  </Link>
                </p>
              ) : (
                <form onSubmit={handleSendInvite} className="grid sm:grid-cols-3 gap-3">
                  <select
                    aria-label="Select matched builder"
                    value={inviteeId}
                    onChange={(e) => setInviteeId(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                  >
                    {invitableMatches.map((m) => (
                      <option key={m._id} value={m.otherUser._id}>
                        {m.otherUser.name} ({m.compatibilityScore}%)
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Assign role"
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                  >
                    {BUILDER_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>

                  <button
                    type="submit"
                    disabled={busy}
                    className="py-2.5 px-4 rounded-xl bg-coral hover:bg-coral-hover text-white text-sm font-bold disabled:opacity-60"
                  >
                    Send Invite
                  </button>

                  <input
                    type="text"
                    value={inviteMsg}
                    onChange={(e) => setInviteMsg(e.target.value)}
                    placeholder="Optional invite message..."
                    className="sm:col-span-3 rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </form>
              )}

              {pendingInvites.length > 0 && (
                <div className="pt-2">
                  <p className="text-xs font-bold uppercase text-slate-500 mb-2">
                    Pending Sent Invitations
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {pendingInvites.map((inv) => (
                      <span
                        key={inv._id}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-medium text-slate-700"
                      >
                        {inv.inviteeId?.name} ({inv.role}) — Pending
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </AppLayout>
  );
}
