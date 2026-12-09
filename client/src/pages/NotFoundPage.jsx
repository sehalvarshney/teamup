import { Link } from 'react-router-dom';
import { Compass, Home } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-surface flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-card p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-coral-light text-coral font-extrabold text-xl flex items-center justify-center mx-auto">
          404
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">Page not found</h1>
        <p className="text-sm text-slate-600">
          The page you&apos;re looking for doesn&apos;t exist or may have moved.
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <Link
            to="/"
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Home className="w-4 h-4" />
            Home
          </Link>
          <Link
            to="/events"
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-coral hover:bg-coral-hover text-white text-sm font-bold"
          >
            <Compass className="w-4 h-4" />
            Explore Events
          </Link>
        </div>
      </div>
    </div>
  );
}
