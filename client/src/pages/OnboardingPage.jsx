import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { ProfileForm } from '../components/ProfileForm.jsx';

export function OnboardingPage() {
  const navigate = useNavigate();

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <span className="inline-block px-3 py-1 rounded-full bg-indigoBrand-light text-indigoBrand text-xs font-bold uppercase tracking-wider">
            Step 1 of 2 — Builder Setup
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
            Complete your builder profile
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Tell us your skills, roles, availability, and who you want to build with so our recommendation engine can rank your best matches.
          </p>
        </div>

        <ProfileForm
          submitLabel="Save & Explore Hackathons"
          onSaved={() => navigate('/events')}
        />
      </div>
    </AppLayout>
  );
}
