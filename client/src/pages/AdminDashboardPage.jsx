import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Users,
  Calendar,
  Flag,
  Check,
  X,
  Ban,
  Plus,
  Trash2
} from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { api } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../utils/formatters.js';

export function AdminDashboardPage() {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [skills, setSkills] = useState([]);
  const [search, setSearch] = useState('');
  const [newSkill, setNewSkill] = useState({ name: '', category: 'Frontend' });
  const [loading, setLoading] = useState(true);

  const loadAdminData = async (q = '') => {
    setLoading(true);
    try {
      const [statsRes, usersRes, skillsRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/users', { params: q ? { search: q } : {} }),
        api.get('/skills', { params: { all: 'true' } })
      ]);
      setStats(statsRes.data.data.stats);
      setUsers(usersRes.data.data.users || []);
      setSkills(skillsRes.data.data.skills || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleOrganiserDecision = async (userId, status) => {
    try {
      await api.patch(`/admin/organisers/${userId}/approve`, { status });
      toast.success(`Organiser ${status.toLowerCase()}`);
      loadAdminData(search);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleToggleBan = async (u) => {
    try {
      await api.patch(`/admin/users/${u._id}/ban`, {
        isBanned: !u.isBanned,
        banReason: !u.isBanned ? 'Suspended by admin' : ''
      });
      toast.success(u.isBanned ? `${u.name} unbanned` : `${u.name} banned`);
      loadAdminData(search);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleAddSkill = async (e) => {
    e.preventDefault();
    if (!newSkill.name.trim()) return;
    try {
      await api.post('/skills', newSkill);
      toast.success(`Added skill "${newSkill.name}"`);
      setNewSkill({ name: '', category: newSkill.category });
      loadAdminData(search);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDeleteSkill = async (skillId) => {
    try {
      await api.delete(`/skills/${skillId}`);
      toast.info('Skill removed');
      loadAdminData(search);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const pendingOrganisers = users.filter(
    (u) => u.role === 'ORGANISER' && u.organiserStatus === 'PENDING'
  );

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Admin Console</h1>
            <p className="text-sm text-slate-600 mt-1">
              Manage users, approve organiser accounts, moderate reports, and maintain skill taxonomy.
            </p>
          </div>
          <Link
            to="/admin/reports"
            className="self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-coral text-white text-xs font-bold hover:bg-coral-hover"
          >
            <Flag className="w-4 h-4" />
            Report Moderation ({stats?.openReports ?? 0} Open)
          </Link>
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Builders', val: stats.totalBuilders, icon: Users },
              { label: 'Pending Organisers', val: stats.pendingOrganisers, icon: ShieldCheck },
              { label: 'Events', val: stats.totalEvents, icon: Calendar },
              { label: 'Open Reports', val: stats.openReports, icon: Flag }
            ].map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                    <span>{s.label}</span>
                    <Icon className="w-4 h-4 text-indigoBrand" />
                  </div>
                  <p className="text-2xl font-extrabold text-slate-900 mt-2">{s.val}</p>
                </div>
              );
            })}
          </div>
        )}

        {/* Pending Organiser Approvals */}
        {pendingOrganisers.length > 0 && (
          <section className="bg-white rounded-2xl border border-amber-200 p-5 space-y-3">
            <h2 className="text-base font-extrabold text-slate-900">
              Pending Organiser Approvals ({pendingOrganisers.length})
            </h2>
            <div className="divide-y divide-slate-100">
              {pendingOrganisers.map((org) => (
                <div key={org._id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{org.name}</p>
                    <p className="text-xs text-slate-500">{org.email}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleOrganiserDecision(org._id, 'APPROVED')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-match text-white text-xs font-bold"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOrganiserDecision(org._id, 'REJECTED')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* User Management */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold text-slate-900">User Management</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadAdminData(search);
              }}
              className="flex gap-2"
            >
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or email..."
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs outline-none focus:border-indigoBrand"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
              >
                Filter
              </button>
            </form>
          </div>

          {loading ? (
            <p className="text-xs text-slate-500">Loading users...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2 pr-3">Role</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.slice(0, 25).map((u) => (
                    <tr key={u._id}>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">{u.name}</td>
                      <td className="py-2.5 pr-3 text-slate-600">{u.email}</td>
                      <td className="py-2.5 pr-3">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                          {u.role}
                          {u.role === 'ORGANISER' ? ` (${u.organiserStatus})` : ''}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        {u.isBanned ? (
                          <span className="text-rose-600 font-bold">
                            BANNED{u.warningCount > 0 ? ` (${u.warningCount} warnings)` : ''}
                          </span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-emerald-600 font-semibold">Active</span>
                            {u.warningCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                {u.warningCount}/3 warnings
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 text-right space-x-2">
                        {u.role === 'ORGANISER' && u.organiserStatus !== 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => handleOrganiserDecision(u._id, 'APPROVED')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold"
                          >
                            Approve
                          </button>
                        )}
                        {u.role !== 'ADMIN' && (
                          <button
                            type="button"
                            onClick={() => handleToggleBan(u)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold ${
                              u.isBanned
                                ? 'bg-slate-100 text-slate-700'
                                : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                            }`}
                          >
                            <Ban className="w-3 h-3" />
                            {u.isBanned ? 'Unban' : 'Ban'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Skill Taxonomy Management */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900">
            Skill Taxonomy ({skills.length})
          </h2>

          <form onSubmit={handleAddSkill} className="flex flex-wrap gap-2">
            <input
              type="text"
              required
              value={newSkill.name}
              onChange={(e) => setNewSkill({ ...newSkill, name: e.target.value })}
              placeholder="New skill name (e.g. Kubernetes)"
              className="flex-1 min-w-[180px] rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <select
              value={newSkill.category}
              onChange={(e) => setNewSkill({ ...newSkill, category: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            >
              {['Frontend', 'Backend', 'Database', 'AI/ML', 'Design', 'Mobile', 'Cloud/DevOps', 'Tools', 'Language', 'Other'].map(
                (cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                )
              )}
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-indigoBrand text-white text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Skill
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {skills.map((sk) => (
              <span
                key={sk._id}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700"
              >
                <span>{sk.name}</span>
                <span className="text-[10px] text-slate-400">({sk.category})</span>
                <button
                  type="button"
                  onClick={() => handleDeleteSkill(sk._id)}
                  className="text-slate-400 hover:text-rose-600"
                  aria-label={`Delete ${sk.name}`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
