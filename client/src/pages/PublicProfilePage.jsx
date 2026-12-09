import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  MapPin,
  GraduationCap,
  Github,
  Linkedin,
  Globe,
  Mail,
  Lock,
  ShieldAlert,
  Clock
} from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { RoleBadge } from '../components/RoleBadge.jsx';
import { ReportBlockModal } from '../components/ReportBlockModal.jsx';
import { CardSkeleton } from '../components/Skeleton.jsx';
import { api } from '../services/api.js';
import { formatSlotLabel, getErrorMessage, safeExternalUrl } from '../utils/formatters.js';

export function PublicProfilePage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [safetyOpen, setSafetyOpen] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .get(`/users/${id}`)
      .then((res) => setData(res.data.data))
      .catch((err) => setErrorMsg(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto">
        {loading ? (
          <CardSkeleton count={1} />
        ) : errorMsg ? (
          <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center">
            <p className="font-bold text-rose-700">{errorMsg}</p>
            <Link to="/events" className="inline-block mt-4 text-sm font-semibold text-indigoBrand">
              Back to Events
            </Link>
          </div>
        ) : (
          data?.user && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-card p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <Avatar name={data.user.name} avatarUrl={data.user.avatarUrl} size="xl" />
                  <div>
                    <h1 className="text-2xl font-extrabold text-slate-900">{data.user.name}</h1>
                    <p className="text-sm text-slate-500">@{data.user.username}</p>
                    {data.user.headline && (
                      <p className="text-sm text-slate-700 mt-1">{data.user.headline}</p>
                    )}
                    <div className="flex flex-wrap gap-3 mt-2 text-xs text-slate-500">
                      {data.user.college && (
                        <span className="inline-flex items-center gap-1">
                          <GraduationCap className="w-3.5 h-3.5 text-indigoBrand" />
                          {data.user.college}
                        </span>
                      )}
                      {data.user.city && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-coral" />
                          {data.user.city}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {!data.isSelf && (
                  <button
                    type="button"
                    onClick={() => setSafetyOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:text-rose-600 hover:border-rose-200"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    Report / Block
                  </button>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase text-slate-500 mb-2">Roles</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(data.user.roles || []).map((r) => (
                      <RoleBadge key={r} role={r} />
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase text-slate-500 mb-2">Looking For</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(data.user.requiredRoles || []).map((r) => (
                      <RoleBadge key={r} role={r} />
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-2.5">
                  Skills
                </h2>
                <div className="flex flex-wrap gap-2">
                  {(data.user.skills || []).map((sk, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700"
                    >
                      {sk.name} · {sk.level}/5
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {(data.user.interests || []).map((i) => (
                  <span key={i} className="px-3 py-1 rounded-full bg-coral-light text-coral text-xs font-semibold">
                    {i}
                  </span>
                ))}
                {(data.user.availability || []).map((a) => (
                  <span
                    key={a}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs"
                  >
                    <Clock className="w-3 h-3" />
                    {formatSlotLabel(a)}
                  </span>
                ))}
              </div>

              {data.user.buildingGoal && (
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase text-slate-500 mb-1">Building Goal</p>
                  <p className="text-sm text-slate-700">{data.user.buildingGoal}</p>
                </div>
              )}

              {/* Contact Links (Privacy-Gated) */}
              <div className="pt-4 border-t border-slate-200">
                <h2 className="text-sm font-bold text-slate-900 mb-2.5">Contact &amp; Social Links</h2>
                {data.isMatched || data.isSelf ? (
                  <div className="flex flex-wrap gap-3">
                    {data.user.email && (
                      <a
                        href={`mailto:${data.user.email}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold hover:bg-slate-200"
                      >
                        <Mail className="w-4 h-4" />
                        {data.user.email}
                      </a>
                    )}
                    {safeExternalUrl(data.user.githubUrl) && (
                      <a
                        href={safeExternalUrl(data.user.githubUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                      >
                        <Github className="w-4 h-4" />
                        GitHub
                      </a>
                    )}
                    {safeExternalUrl(data.user.linkedinUrl) && (
                      <a
                        href={safeExternalUrl(data.user.linkedinUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold"
                      >
                        <Linkedin className="w-4 h-4" />
                        LinkedIn
                      </a>
                    )}
                    {safeExternalUrl(data.user.portfolioUrl) && (
                      <a
                        href={safeExternalUrl(data.user.portfolioUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigoBrand text-white text-xs font-semibold"
                      >
                        <Globe className="w-4 h-4" />
                        Portfolio
                      </a>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-600">
                    <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>
                      Contact links (Email, GitHub, LinkedIn, Portfolio) remain hidden until you both LIKE each other.
                    </span>
                  </div>
                )}
              </div>
            </div>
          )
        )}

        <ReportBlockModal
          isOpen={safetyOpen}
          onClose={() => setSafetyOpen(false)}
          targetUser={data?.user}
          onBlocked={() => setErrorMsg('You have blocked this user.')}
        />
      </div>
    </AppLayout>
  );
}
