export const BUILDER_ROLES = [
  'FRONTEND',
  'BACKEND',
  'FULLSTACK',
  'ML',
  'DESIGN',
  'MOBILE',
  'DEVOPS',
  'PITCH/PM'
];

export const ROLE_META = {
  FRONTEND: { label: 'Frontend', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
  BACKEND: { label: 'Backend', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  FULLSTACK: { label: 'Full-Stack', badge: 'bg-violet-50 text-violet-700 border-violet-200' },
  ML: { label: 'AI / ML', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  DESIGN: { label: 'UI/UX Design', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
  MOBILE: { label: 'Mobile', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  DEVOPS: { label: 'DevOps', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
  'PITCH/PM': { label: 'Pitch / PM', badge: 'bg-orange-50 text-orange-700 border-orange-200' }
};

export const AVAILABILITY_SLOTS = [
  { id: 'weekday-mornings', label: 'Weekday Mornings' },
  { id: 'weekday-afternoons', label: 'Weekday Afternoons' },
  { id: 'evenings', label: 'Evenings' },
  { id: 'late-nights', label: 'Late Nights' },
  { id: 'weekends', label: 'Weekends' },
  { id: 'full-weekend-sprint', label: 'Full Weekend Sprint' }
];

export const INTEREST_OPTIONS = [
  'AI',
  'EdTech',
  'HealthTech',
  'FinTech',
  'ClimateTech',
  'Web3',
  'DevTools',
  'Cybersecurity',
  'Gaming',
  'Social Impact',
  'Robotics',
  'AR/VR',
  'Open Source',
  'SaaS'
];

export const EXPERIENCE_LEVELS = [
  { value: 1, label: 'Beginner (0-1 hackathons)' },
  { value: 2, label: 'Intermediate (2-3 hackathons)' },
  { value: 3, label: 'Advanced (4+ hackathons)' },
  { value: 4, label: 'Veteran / Mentor' }
];

export const REPORT_REASONS = [
  { value: 'SPAM', label: 'Spam or self-promotion' },
  { value: 'HARASSMENT', label: 'Harassment or disrespectful behavior' },
  { value: 'FAKE_PROFILE', label: 'Fake or misleading profile' },
  { value: 'INAPPROPRIATE_CONTENT', label: 'Inappropriate content' },
  { value: 'SCAM', label: 'Scam or phishing attempt' },
  { value: 'OTHER', label: 'Other safety concern' }
];
