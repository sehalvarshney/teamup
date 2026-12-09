export function CardSkeleton({ count = 3 }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-2xl border border-slate-200/80 p-5 animate-pulse space-y-3"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-slate-200" />
            <div className="flex-1 space-y-2">
              <div className="h-4 bg-slate-200 rounded w-2/3" />
              <div className="h-3 bg-slate-100 rounded w-1/2" />
            </div>
          </div>
          <div className="h-3 bg-slate-100 rounded w-full" />
          <div className="h-3 bg-slate-100 rounded w-5/6" />
          <div className="flex gap-2 pt-2">
            <div className="h-6 w-16 bg-slate-200 rounded-full" />
            <div className="h-6 w-20 bg-slate-200 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DeckSkeleton() {
  return (
    <div className="max-w-md mx-auto bg-white rounded-3xl border border-slate-200 p-6 shadow-card animate-pulse space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-14 h-14 rounded-full bg-slate-200" />
          <div className="space-y-2">
            <div className="h-5 w-32 bg-slate-200 rounded" />
            <div className="h-3 w-24 bg-slate-100 rounded" />
          </div>
        </div>
        <div className="h-8 w-24 bg-slate-200 rounded-full" />
      </div>
      <div className="h-4 w-full bg-slate-100 rounded" />
      <div className="h-24 w-full bg-slate-100 rounded-2xl" />
      <div className="h-20 w-full bg-slate-100 rounded-2xl" />
    </div>
  );
}
