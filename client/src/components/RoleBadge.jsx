import { ROLE_META } from '../utils/constants.js';

export function RoleBadge({ role, size = 'sm' }) {
  const meta = ROLE_META[role] || {
    label: role,
    badge: 'bg-slate-100 text-slate-700 border-slate-200'
  };

  const sizeClass = size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center font-semibold rounded-full border ${meta.badge} ${sizeClass}`}
    >
      {meta.label}
    </span>
  );
}
