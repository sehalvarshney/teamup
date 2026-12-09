export function ScoreBadge({ score = 0, breakdown }) {
  const color =
    score >= 75
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : score >= 55
      ? 'bg-indigoBrand-light text-indigoBrand border-indigo-200'
      : 'bg-amber-50 text-amber-700 border-amber-200';

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-bold border ${color}`}
      >
        <span>{score}% Match</span>
      </span>
      {breakdown && (
        <span className="text-[11px] text-slate-500">
          C:{Math.round((breakdown.complementarity || 0) * 100)}% · I:
          {Math.round((breakdown.interests || 0) * 100)}% · A:
          {Math.round((breakdown.availability || 0) * 100)}%
        </span>
      )}
    </div>
  );
}
