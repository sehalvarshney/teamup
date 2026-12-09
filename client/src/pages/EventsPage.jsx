import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Users, Flame, Search, CheckCircle2 } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { CardSkeleton } from '../components/Skeleton.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatDate, getErrorMessage } from '../utils/formatters.js';

export function EventsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterJoined, setFilterJoined] = useState(false);

  const loadEvents = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (filterJoined) params.joined = 'true';
      const { data } = await api.get('/events', { params });
      setEvents(data.data.events || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [filterJoined]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadEvents();
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Hackathon Events</h1>
            <p className="text-sm text-slate-600 mt-1">
              Join a hackathon, set your needed teammate roles, and start discovering compatible builders.
            </p>
          </div>
          {user?.role === 'BUILDER' && (
            <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 self-start">
              <button
                type="button"
                onClick={() => setFilterJoined(false)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  !filterJoined ? 'bg-indigoBrand text-white' : 'text-slate-600'
                }`}
              >
                All Events
              </button>
              <button
                type="button"
                onClick={() => setFilterJoined(true)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  filterJoined ? 'bg-indigoBrand text-white' : 'text-slate-600'
                }`}
              >
                Joined
              </button>
            </div>
          )}
        </div>

        <search>
          <form onSubmit={handleSearchSubmit} className="flex gap-2 max-w-xl">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search hackathons by name, theme, or city..."
                className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-indigoBrand"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
            >
              Search
            </button>
          </form>
        </search>

        {loading ? (
          <CardSkeleton count={3} />
        ) : events.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title={filterJoined ? 'No joined hackathons yet' : 'No hackathons found'}
            description={
              filterJoined
                ? 'Switch to All Events and join a hackathon to unlock teammate discovery.'
                : 'Try clearing your search query or check back soon.'
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((ev) => (
              <article
                key={ev._id}
                className="bg-white rounded-2xl border border-slate-200 shadow-card p-5 flex flex-col justify-between gap-4 hover:border-indigoBrand/40 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                        ev.status === 'ACTIVE'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-indigoBrand-light text-indigoBrand'
                      }`}
                    >
                      {ev.status}
                    </span>
                    {ev.isJoined && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        Joined
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900 line-clamp-2">{ev.name}</h2>
                    <p className="text-sm text-slate-600 mt-1 line-clamp-3">{ev.description}</p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(ev.themes || []).slice(0, 4).map((t) => (
                      <span
                        key={t}
                        className="px-2.5 py-0.5 rounded-full bg-coral-light text-coral text-xs font-medium"
                      >
                        {t}
                      </span>
                    ))}
                  </div>

                  <div className="space-y-1 text-xs text-slate-500 pt-1">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-indigoBrand" />
                      <span>
                        {formatDate(ev.startDate)} – {formatDate(ev.endDate)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-coral" />
                      <span>{ev.location}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-500" />
                      <span>
                        {ev.participantCount} builders · Team size {ev.minTeamSize}–{ev.maxTeamSize}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2 pt-3 border-t border-slate-100">
                  <Link
                    to={`/events/${ev._id}`}
                    className="flex-1 text-center py-2.5 px-3 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    View Details
                  </Link>
                  {ev.isJoined && user?.role === 'BUILDER' && (
                    <Link
                      to={`/events/${ev._id}/discover`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-coral hover:bg-coral-hover text-white text-xs font-bold"
                    >
                      <Flame className="w-3.5 h-3.5" />
                      Discover
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
